# Translations System Setup

This guide walks you through setting up the centralized translations system for AquaMundi.

## Prerequisites

- PostgreSQL 12+ installed and running
- Node.js 16+ installed
- Access to your database with admin privileges

## Step 1: Create the Database Schema

Run the schema creation script:

```bash
# Connect to your PostgreSQL database
psql -U postgres -d aquamundi

# Run the schema file
\i database/translations-schema.sql
```

Or using command line:

```bash
psql -U postgres -d aquamundi -f database/translations-schema.sql
```

This creates:
- 7 tables for translation management
- Indexes for performance
- Triggers for automatic updates
- Helper views for querying
- Initial language and namespace setup

## Step 2: Seed Translations from Existing Dictionaries

Run the seed script to migrate your existing `en.json` and `es.json` files:

```bash
cd backed

# Set environment variables
export DB_HOST=localhost
export DB_PORT=5432
export DB_NAME=aquamundi
export DB_USER=postgres
export DB_PASSWORD=your_password

# Run the seed script
node scripts/seed-translations.js
```

This will:
- Flatten your existing dictionaries
- Insert all translation keys
- Insert English and Spanish values
- Update cache metadata
- Show summary statistics

## Step 3: Update Server Configuration

The translation routes are already added to `server.js`:

- `/api/translations` - Public translation endpoints
- `/api/admin/translations` - Protected admin endpoints

No additional configuration needed!

## Step 4: Update Frontend Environment

Add to your `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

For production, set this to your backend URL:

```env
NEXT_PUBLIC_API_URL=https://api.aquamundi.org
```

## API Endpoints

### Public Endpoints

**Get Translations**
```http
GET /api/translations?lang=es&namespace=shop,cart
```

**Get Available Languages**
```http
GET /api/translations/languages
```

**Get Translation Stats**
```http
GET /api/translations/stats
```

**Get Content Block**
```http
GET /api/translations/content/flowers-hero?lang=es
```

### Admin Endpoints (Require Authentication)

**Add Language**
```http
POST /api/admin/translations/languages
{
  "code": "fr",
  "name": "French",
  "native_name": "Français"
}
```

**Add Translation Key**
```http
POST /api/admin/translations/keys
{
  "namespace": "shop",
  "key": "shop.newKey",
  "default_value": "Default text",
  "description": "Description for translators"
}
```

**Add/Update Translation Value**
```http
POST /api/admin/translations/values
{
  "key_id": 123,
  "language_code": "fr",
  "value": "Texte traduit"
}
```

**Bulk Update**
```http
POST /api/admin/translations/values/bulk
{
  "language_code": "fr",
  "translations": [
    {
      "namespace": "shop",
      "key": "shop.title",
      "value": "Boutique"
    }
  ]
}
```

## Testing

### Test the API

```bash
# Get Spanish translations for the shop namespace
curl "http://localhost:5000/api/translations?lang=es&namespace=shop"

# Get all available languages
curl "http://localhost:5000/api/translations/languages"

# Get translation statistics
curl "http://localhost:5000/api/translations/stats"
```

### Test the Frontend

The frontend will automatically use the new translation client. Visit:

```
http://localhost:3000/es
http://localhost:3000/en
```

Check the browser console for any translation loading errors.

## Adding New Languages

1. **Add the language via API or directly in database:**

```sql
INSERT INTO languages (code, name, native_name, enabled)
VALUES ('fr', 'French', 'Français', TRUE);
```

2. **Translate the content** using the admin API or a translation management UI.

3. **Update i18n config** in `frontend/i18n/config.js`:

```javascript
export const locales = ['en', 'es', 'fr'];
```

4. **Add country mapping** if needed:

```javascript
export const countryToLocale = {
  ES: 'es',
  FR: 'fr',
  // ... etc
};
```

## Monitoring & Maintenance

### View Missing Translations

```sql
SELECT * FROM v_missing_translations WHERE language_code = 'fr';
```

### Count Translations Per Language

```sql
SELECT
  l.name,
  COUNT(tv.id) as translation_count
FROM languages l
LEFT JOIN translation_values tv ON tv.language_code = l.code
WHERE l.enabled = TRUE
GROUP BY l.name;
```

### Find Recently Updated Translations

```sql
SELECT
  tn.namespace,
  tk.key,
  tv.value,
  tv.updated_at
FROM translation_values tv
JOIN translation_keys tk ON tv.translation_key_id = tk.id
JOIN translation_namespaces tn ON tk.namespace_id = tn.id
WHERE tv.language_code = 'es'
ORDER BY tv.updated_at DESC
LIMIT 20;
```

## Performance Notes

- **Caching**: The frontend caches translations for 1 hour with stale-while-revalidate of 24 hours.
- **ETags**: The API returns ETags for efficient cache validation.
- **Indexes**: All critical columns are indexed for fast lookups.
- **Fallback**: The frontend keeps local dictionaries as fallbacks if the API is unavailable.

## Troubleshooting

### Translations Not Loading

1. Check backend is running: `curl http://localhost:5000/health`
2. Check database connection: `node scripts/test-db-connection.js`
3. Verify translations exist: `curl http://localhost:5000/api/translations?lang=en`
4. Check browser console for errors
5. Verify `NEXT_PUBLIC_API_URL` is set correctly

### API Returns Empty Data

Run the seed script again:

```bash
node scripts/seed-translations.js
```

### Performance Issues

Check query performance:

```sql
EXPLAIN ANALYZE
SELECT * FROM v_translations
WHERE namespace = 'shop' AND language_code = 'es';
```

Ensure indexes are in place:

```sql
SELECT * FROM pg_indexes WHERE tablename LIKE 'translation%';
```

## Migration from File-Based to Database

The system is designed to work with both:

1. **During transition**: The frontend tries the API first, falls back to local files.
2. **After migration**: You can remove `i18n/dictionaries/*.json` files once all translations are in the database.
3. **Rollback**: If needed, the system automatically falls back to local files.

## Next Steps

1. **Build Admin UI**: Create a user-friendly translation management interface
2. **Add More Languages**: Use the API to add French, German, etc.
3. **Integrate Translation Services**: Connect to Google Translate API for auto-translation
4. **Content Blocks**: Start using content_blocks table for large structured content
5. **Analytics**: Track which translations are most viewed/used

## Support

For issues or questions, check:
- Backend logs: `tail -f logs/error.log`
- Database logs: `tail -f /var/log/postgresql/postgresql-main.log`
- Frontend console: Browser DevTools → Console

