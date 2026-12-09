import type { Report, SlaZone } from '@/types/pastara';

/**
 * Adds N working days (Monday–Friday, excluding national holidays per BR-018 / OS-09).
 */
export function addWorkingDays(start: Date, workingDays: number): Date {
  const date = new Date(start.getTime());
  let added = 0;
  while (added < workingDays) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) {
      added++;
    }
  }
  return date;
}

export interface SlaSummary {
  zone: SlaZone;
  remainingSeconds: number;
  elapsedRatio: number;
  label: string;
  shortCountdown: string;
}

export function formatDurationSeconds(totalSeconds: number): string {
  const abs = Math.abs(Math.floor(totalSeconds));
  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (days >= 2) {
    return `${days} hari ${hours} jam`;
  }
  const totalHours = days * 24 + hours;
  return `${pad(totalHours)}:${pad(mins)}:${pad(secs)}`;
}

/**
 * Evaluates SLA zone and countdown anchored to serverTimeMs (BR-005..BR-009, BR-037, D-03, D-08).
 */
export function evaluateSla(report: Report, serverTimeMs: number): SlaSummary {
  if (report.status === 'BUDGET_SCHEDULED') {
    if (report.budgetSchedule) {
      return {
        zone: 'APBD',
        remainingSeconds: 0,
        elapsedRatio: 0,
        label: `Masuk Anggaran ${report.budgetSchedule.fiscalYear}, Target ${report.budgetSchedule.targetQuarter}`,
        shortCountdown: `Anggaran ${report.budgetSchedule.fiscalYear} (${report.budgetSchedule.targetQuarter})`,
      };
    }
    return {
      zone: 'APBD',
      remainingSeconds: 0,
      elapsedRatio: 0,
      label: 'Masuk Jadwal Anggaran APBD',
      shortCountdown: 'Terjadwal APBD',
    };
  }

  if (
    report.status === 'VERIFIED_CLOSED' ||
    report.status === 'AUTO_VERIFIED_CLOSED' ||
    report.status === 'CLOSED_BY_AUDIT' ||
    report.status === 'REJECTED'
  ) {
    return {
      zone: 'STOPPED',
      remainingSeconds: 0,
      elapsedRatio: 0,
      label: report.status === 'REJECTED' ? 'Laporan ditolak' : 'Selesai terverifikasi',
      shortCountdown: 'Selesai',
    };
  }

  if (report.status === 'PENDING_CITIZEN_SIGN_OFF') {
    if (report.signoffDeadlineAt) {
      const remaining = Math.max(
        0,
        Math.floor((new Date(report.signoffDeadlineAt).getTime() - serverTimeMs) / 1000),
      );
      const hoursLeft = Math.ceil(remaining / 3600);
      return {
        zone: 'PAUSED',
        remainingSeconds: remaining,
        elapsedRatio: 0,
        label: `Menunggu Konfirmasi Warga (sisa ${hoursLeft} jam)`,
        shortCountdown: `Konfirmasi ${formatDurationSeconds(remaining)}`,
      };
    }
    return {
      zone: 'PAUSED',
      remainingSeconds: 0,
      elapsedRatio: 0,
      label: 'Menunggu Konfirmasi Warga (batas 72 jam)',
      shortCountdown: 'Konfirmasi Warga',
    };
  }

  if (report.status === 'DISPUTED') {
    return {
      zone: 'PAUSED',
      remainingSeconds: 0,
      elapsedRatio: 0,
      label: 'Sedang diperiksa Inspektorat',
      shortCountdown: 'Ditinjau Inspektorat',
    };
  }

  if (report.status === 'IN_PROGRESS' || report.status === 'REOPENED_BY_AUDIT') {
    if (report.slaDeadlineAt) {
      const endMs = new Date(report.slaDeadlineAt).getTime();
      const remainingSeconds = Math.floor((endMs - serverTimeMs) / 1000);
      const totalSeconds = Math.max(3600, (report.slaHours || 72) * 3600);
      const elapsedRatio = report.slaCycleStartedAt
        ? (serverTimeMs - new Date(report.slaCycleStartedAt).getTime()) /
          Math.max(1000, endMs - new Date(report.slaCycleStartedAt).getTime())
        : 1 - remainingSeconds / totalSeconds;

      if (remainingSeconds <= 0 || report.isSlaOverdue || report.slaZone === 'RED') {
        const lateHours = Math.max(1, Math.ceil(Math.abs(remainingSeconds) / 3600));
        return {
          zone: 'RED',
          remainingSeconds,
          elapsedRatio: Math.max(1, elapsedRatio),
          label: `Terlambat ${lateHours} jam`,
          shortCountdown: `Terlambat ${lateHours}j`,
        };
      }

      const isYellow = report.slaCycleStartedAt
        ? elapsedRatio >= 0.7
        : report.slaZone === 'YELLOW' || (report.slaZone !== 'GREEN' && elapsedRatio >= 0.7);

      if (isYellow) {
        return {
          zone: 'YELLOW',
          remainingSeconds,
          elapsedRatio,
          label: `Mendekati batas waktu (sisa ${formatDurationSeconds(remainingSeconds)})`,
          shortCountdown: `Sisa ${formatDurationSeconds(remainingSeconds)}`,
        };
      }

      return {
        zone: 'GREEN',
        remainingSeconds,
        elapsedRatio,
        label: `Batas waktu berjalan (sisa ${formatDurationSeconds(remainingSeconds)})`,
        shortCountdown: `Sisa ${formatDurationSeconds(remainingSeconds)}`,
      };
    }

    if (report.isSlaOverdue || report.slaZone === 'RED') {
      return {
        zone: 'RED',
        remainingSeconds: 0,
        elapsedRatio: 1,
        label: 'Melewati batas waktu penanganan',
        shortCountdown: 'Terlambat',
      };
    }
  }

  return {
    zone: 'NONE',
    remainingSeconds: 0,
    elapsedRatio: 0,
    label: 'Menunggu verifikasi unit kerja',
    shortCountdown: 'Belum berjalan',
  };
}

export function formatWib(iso: string): string {
  const date = new Date(iso);
  return (
    new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date) + ' WIB'
  );
}
