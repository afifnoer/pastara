import type { AuditLog, GlobalStats, OpdScorecardRow, OpdUnit, Report } from '@/types/pastara';

const FINAL_RESOLVED_STATUSES = new Set([
  'VERIFIED_CLOSED',
  'AUTO_VERIFIED_CLOSED',
  'CLOSED_BY_AUDIT',
]);

export function computeGlobalStats(reports: Report[]): GlobalStats {
  const stats: GlobalStats = {
    totalValid: 0,
    pendingVerification: 0,
    inProgress: 0,
    budgetScheduled: 0,
    pendingSignOff: 0,
    disputed: 0,
    verifiedPhysical: 0,
    closedByAudit: 0,
    rejected: 0,
  };

  for (const r of reports) {
    if (r.status === 'REJECTED') {
      stats.rejected++;
      continue;
    }
    stats.totalValid++;
    switch (r.status) {
      case 'ROUTED_TO_UNIT':
      case 'SUBMITTED':
        stats.pendingVerification++;
        break;
      case 'IN_PROGRESS':
      case 'REOPENED_BY_AUDIT':
        stats.inProgress++;
        break;
      case 'BUDGET_SCHEDULED':
        stats.budgetScheduled++;
        break;
      case 'PENDING_CITIZEN_SIGN_OFF':
        stats.pendingSignOff++;
        break;
      case 'DISPUTED':
        stats.disputed++;
        break;
      case 'VERIFIED_CLOSED':
      case 'AUTO_VERIFIED_CLOSED':
        stats.verifiedPhysical++;
        break;
      case 'CLOSED_BY_AUDIT':
        stats.closedByAudit++;
        break;
    }
  }
  return stats;
}

/**
 * Exact OPD Compliance Scorecard Formula (PRD_Pastara.pdf Bab 4.7, BR-014, BR-033, BR-034):
 * - Valid Tickets = All - REJECTED (secret reports ARE included in aggregate metrics)
 * - SLA Compliance Rate = (final tickets with isLate=false) / (final tickets that were IN_PROGRESS + active tickets with isSlaOverdue=true) * 100
 * - Physical Resolution Rate = (VERIFIED_CLOSED + AUTO_VERIFIED_CLOSED) / Valid Tickets * 100
 * - Dispute Rate = (tickets ever DISPUTED) / (tickets ever PENDING_CITIZEN_SIGN_OFF) * 100
 * - Weighted Compliance Score = 0.5*SLA + 0.3*Physical + 0.2*(100 - Dispute), redistributing weights proportionally when any denominator is 0.
 */
export function computeOpdScorecards(
  units: OpdUnit[],
  reports: Report[],
  auditLogs: AuditLog[],
): OpdScorecardRow[] {
  const everInProgressIds = new Set<string>();
  const everSignOffIds = new Set<string>();
  const everDisputedIds = new Set<string>();
  const everReopenedIds = new Set<string>();

  for (const log of auditLogs) {
    if (!log.reportId) continue;
    if (log.toStatus === 'IN_PROGRESS' || log.actionType === 'ASSIGNED' || log.actionType === 'EXECUTION_STARTED') {
      everInProgressIds.add(log.reportId);
    }
    if (log.toStatus === 'PENDING_CITIZEN_SIGN_OFF' || log.actionType === 'EVIDENCE_SUBMITTED') {
      everSignOffIds.add(log.reportId);
    }
    if (log.toStatus === 'DISPUTED' || log.actionType === 'CITIZEN_REJECTED') {
      everDisputedIds.add(log.reportId);
    }
    if (log.toStatus === 'REOPENED_BY_AUDIT' || log.actionType === 'AUDIT_REOPENED') {
      everReopenedIds.add(log.reportId);
    }
  }

  // Also infer directly from report state for resilience
  for (const r of reports) {
    if (r.slaStartedAt) everInProgressIds.add(r.id);
    if (
      r.status === 'PENDING_CITIZEN_SIGN_OFF' ||
      r.status === 'VERIFIED_CLOSED' ||
      r.status === 'AUTO_VERIFIED_CLOSED' ||
      r.status === 'DISPUTED' ||
      r.status === 'CLOSED_BY_AUDIT' ||
      r.photos.some((p) => p.type === 'AFTER')
    ) {
      everSignOffIds.add(r.id);
    }
    if (r.status === 'DISPUTED' || r.disputes.length > 0) everDisputedIds.add(r.id);
    if (r.status === 'REOPENED_BY_AUDIT' || r.currentCycle > 1) everReopenedIds.add(r.id);
  }

  return units
    .filter((u) => u.isActive)
    .map((unit) => {
      const unitReports = reports.filter((r) => r.opdUnitId === unit.id);
      const valid = unitReports.filter((r) => r.status !== 'REJECTED');
      const rejectedCount = unitReports.length - valid.length;
      const secretCount = valid.filter((r) => r.isSecret).length;
      const budgetScheduledCount = valid.filter((r) => r.status === 'BUDGET_SCHEDULED').length;
      const verifiedPhysicalCount = valid.filter(
        (r) => r.status === 'VERIFIED_CLOSED' || r.status === 'AUTO_VERIFIED_CLOSED',
      ).length;
      const closedByAuditCount = valid.filter((r) => r.status === 'CLOSED_BY_AUDIT').length;
      const activeCount = valid.filter(
        (r) =>
          r.status === 'SUBMITTED' ||
          r.status === 'ROUTED_TO_UNIT' ||
          r.status === 'IN_PROGRESS' ||
          r.status === 'PENDING_CITIZEN_SIGN_OFF' ||
          r.status === 'REOPENED_BY_AUDIT',
      ).length;
      const activeDisputedCount = valid.filter((r) => r.status === 'DISPUTED').length;
      const overdueCount = valid.filter((r) => r.isSlaOverdue).length;
      const reopenedCount = valid.filter((r) => everReopenedIds.has(r.id)).length;

      if (valid.length === 0) {
        return {
          unitId: unit.id,
          unitName: unit.name,
          level: unit.level,
          validTickets: 0,
          budgetScheduledCount: 0,
          verifiedPhysicalCount: 0,
          closedByAuditCount: 0,
          activeCount: 0,
          disputedCount: 0,
          overdueCount: 0,
          reopenedCount: 0,
          rejectedCount,
          secretCount: 0,
          slaComplianceRate: null,
          physicalResolutionRate: null,
          disputeRate: null,
          physicalQualityIndex: null,
          complianceScore: null,
        };
      }

      const finalOperational = valid.filter(
        (r) => FINAL_RESOLVED_STATUSES.has(r.status) && everInProgressIds.has(r.id),
      );
      const finalOnTime = finalOperational.filter((r) => !r.isLate);
      const activeOverdue = valid.filter(
        (r) => !FINAL_RESOLVED_STATUSES.has(r.status) && r.isSlaOverdue,
      );
      const slaDenom = finalOperational.length + activeOverdue.length;
      const slaComplianceRate = slaDenom > 0 ? round1((finalOnTime.length / slaDenom) * 100) : null;

      const physicalResolutionRate = round1((verifiedPhysicalCount / valid.length) * 100);

      const signOffCount = valid.filter((r) => everSignOffIds.has(r.id)).length;
      const disputedCount = valid.filter((r) => everDisputedIds.has(r.id)).length;
      const disputeRate = signOffCount > 0 ? round1((disputedCount / signOffCount) * 100) : null;

      const rated = valid.filter((r) => r.rating != null);
      const physicalQualityIndex =
        rated.length > 0
          ? round1(
              rated.reduce((sum, r) => sum + (r.rating?.physicalQualityScore ?? 0), 0) / rated.length,
            )
          : null;

      const parts: Array<{ value: number; weight: number }> = [];
      if (slaComplianceRate !== null) parts.push({ value: slaComplianceRate, weight: 0.5 });
      if (physicalResolutionRate !== null) parts.push({ value: physicalResolutionRate, weight: 0.3 });
      if (disputeRate !== null) parts.push({ value: 100 - disputeRate, weight: 0.2 });

      const totalWeight = parts.reduce((acc, p) => acc + p.weight, 0);
      const complianceScore =
        totalWeight > 0
          ? round1(parts.reduce((acc, p) => acc + p.value * (p.weight / totalWeight), 0))
          : null;

      return {
        unitId: unit.id,
        unitName: unit.name,
        level: unit.level,
        validTickets: valid.length,
        budgetScheduledCount,
        verifiedPhysicalCount,
        closedByAuditCount,
        activeCount,
        disputedCount: activeDisputedCount,
        overdueCount,
        reopenedCount,
        rejectedCount,
        secretCount,
        slaComplianceRate,
        physicalResolutionRate,
        disputeRate,
        physicalQualityIndex,
        complianceScore,
      };
    })
    .sort((a, b) => (b.complianceScore ?? -1) - (a.complianceScore ?? -1));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}
