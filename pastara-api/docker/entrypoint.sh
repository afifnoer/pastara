#!/bin/sh
set -e

cd /var/www/html

# Ensure writable directories for mounted Dokploy persistent volumes
mkdir -p \
    storage/app/public/avatars \
    storage/app/public/reports/2026/11 \
    storage/app/public/documents/2026/11 \
    storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache

sync_media_file() {
    src="$1"
    dst="$2"
    [ -f "$src" ] || return 0
    if [ ! -f "$dst" ] || [ "$(wc -c < "$src")" != "$(wc -c < "$dst")" ]; then
        cp -f "$src" "$dst"
    fi
}

# Sync curated simulation WebP photos, legacy aliases, and RKA PDFs idempotently on container startup
if [ "${SYNC_SEED_MEDIA:-true}" = "true" ]; then
    for src in database/seeders/media/reports/*.webp; do
        [ -f "$src" ] || continue
        sync_media_file "$src" "storage/app/public/reports/2026/11/$(basename "$src")"
    done

    sync_media_file "database/seeders/media/reports/pju-before-1.webp" "storage/app/public/reports/2026/11/seed-before.webp"
    sync_media_file "database/seeders/media/reports/pju-before-1-thumb.webp" "storage/app/public/reports/2026/11/seed-before-thumb.webp"
    sync_media_file "database/seeders/media/reports/pju-after-1.webp" "storage/app/public/reports/2026/11/seed-after.webp"
    sync_media_file "database/seeders/media/reports/pju-after-1-thumb.webp" "storage/app/public/reports/2026/11/seed-after-thumb.webp"
    sync_media_file "database/seeders/media/reports/road-progress-1.webp" "storage/app/public/reports/2026/11/seed-progress.webp"
    sync_media_file "database/seeders/media/reports/road-progress-1-thumb.webp" "storage/app/public/reports/2026/11/seed-progress-thumb.webp"
    sync_media_file "database/seeders/media/reports/road-dispute-1.webp" "storage/app/public/reports/2026/11/seed-dispute.webp"
    sync_media_file "database/seeders/media/reports/road-dispute-1-thumb.webp" "storage/app/public/reports/2026/11/seed-dispute-thumb.webp"

    for src in database/seeders/media/documents/*.pdf; do
        [ -f "$src" ] || continue
        sync_media_file "$src" "storage/app/public/documents/2026/11/$(basename "$src")"
    done
fi

chown -R www-data:www-data storage bootstrap/cache
chmod -R ug+rwx storage bootstrap/cache

# Generate dynamic Nginx CORS allowlist map for /storage/* from FRONTEND_URL
CORS_MAP="/etc/nginx/pastara-storage-cors.map"
{
    printf 'map $http_origin $pastara_storage_cors_origin {\n'
    printf '    default "";\n'
    OLD_IFS="$IFS"
    IFS=','
    for raw_origin in ${FRONTEND_URL:-http://localhost:5173}; do
        origin=$(printf '%s' "$raw_origin" | tr -d ' \t\r\n' | sed 's:/*$::')
        case "$origin" in
            http://*|https://*)
                printf '    "%s" $http_origin;\n' "$origin"
                ;;
        esac
    done
    IFS="$OLD_IFS"
    printf '}\n'
} > "$CORS_MAP"

# Ensure public/storage symlink points to storage/app/public
if [ ! -L public/storage ]; then
    rm -rf public/storage
    php artisan storage:link --no-interaction
fi

# Refresh caches using runtime environment variables from Dokploy
php artisan config:clear --no-interaction
php artisan route:clear --no-interaction
php artisan view:clear --no-interaction

if [ "${APP_ENV:-production}" = "production" ] || [ "${APP_ENV:-}" = "staging" ]; then
    php artisan config:cache --no-interaction
    php artisan route:cache --no-interaction
    php artisan view:cache --no-interaction
fi

# Optionally run migrations on container startup when explicitly enabled
if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    php artisan migrate --force --no-interaction
fi

exec "$@"
