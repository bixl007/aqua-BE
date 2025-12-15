-- =====================================================
-- TRANSLATIONS SYSTEM SCHEMA
-- PostgreSQL schema for centralized i18n management
-- =====================================================

-- Languages table - stores all supported languages
CREATE TABLE IF NOT EXISTS languages (
  code VARCHAR(10) PRIMARY KEY,                    -- ISO language code (en, es, fr, de, etc.)
  name VARCHAR(100) NOT NULL,                      -- Display name (English, Español, Français)
  native_name VARCHAR(100),                        -- Native display (English, Español, Français)
  enabled BOOLEAN DEFAULT TRUE,                    -- Whether this language is active
  is_default BOOLEAN DEFAULT FALSE,                -- Default fallback language
  direction VARCHAR(3) DEFAULT 'ltr',              -- Text direction: ltr or rtl
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index for enabled languages lookup
CREATE INDEX IF NOT EXISTS idx_languages_enabled ON languages(enabled) WHERE enabled = TRUE;

-- Translation namespaces - logical grouping of translation keys
CREATE TABLE IF NOT EXISTS translation_namespaces (
  id SERIAL PRIMARY KEY,
  namespace VARCHAR(100) UNIQUE NOT NULL,          -- e.g., 'common', 'shop', 'flowers', 'about'
  description TEXT,                                -- What this namespace contains
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Translation keys - individual translatable strings
CREATE TABLE IF NOT EXISTS translation_keys (
  id SERIAL PRIMARY KEY,
  namespace_id INTEGER REFERENCES translation_namespaces(id) ON DELETE CASCADE,
  key VARCHAR(255) NOT NULL,                       -- Dot-notation key: 'shop.addToCart'
  default_value TEXT,                              -- Default English text for reference
  description TEXT,                                -- Context for translators
  context JSONB,                                   -- Additional metadata (pluralization rules, etc.)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(namespace_id, key)
);

-- Create index for fast key lookup
CREATE INDEX IF NOT EXISTS idx_translation_keys_namespace ON translation_keys(namespace_id);
CREATE INDEX IF NOT EXISTS idx_translation_keys_key ON translation_keys(key);

-- Translation values - actual translated strings per language
CREATE TABLE IF NOT EXISTS translation_values (
  id SERIAL PRIMARY KEY,
  translation_key_id INTEGER REFERENCES translation_keys(id) ON DELETE CASCADE,
  language_code VARCHAR(10) REFERENCES languages(code) ON DELETE CASCADE,
  value TEXT NOT NULL,                             -- Translated text
  is_approved BOOLEAN DEFAULT FALSE,               -- Quality control flag
  translated_by VARCHAR(100),                      -- Translator ID/name
  reviewed_by VARCHAR(100),                        -- Reviewer ID/name
  notes TEXT,                                      -- Translator notes
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(translation_key_id, language_code)
);

-- Create indexes for translation lookups
CREATE INDEX IF NOT EXISTS idx_translation_values_key_lang ON translation_values(translation_key_id, language_code);
CREATE INDEX IF NOT EXISTS idx_translation_values_lang ON translation_values(language_code);
CREATE INDEX IF NOT EXISTS idx_translation_values_approved ON translation_values(is_approved);

-- Content blocks - for large structured content (pages, sections)
CREATE TABLE IF NOT EXISTS content_blocks (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(255) UNIQUE NOT NULL,               -- URL-friendly identifier: 'flowers-hero', 'about-mission'
  type VARCHAR(50) NOT NULL,                       -- 'page', 'section', 'component'
  category VARCHAR(100),                           -- Group related blocks: 'flowers', 'shop', etc.
  schema JSONB,                                    -- JSON schema defining the content structure
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index for content block lookups
CREATE INDEX IF NOT EXISTS idx_content_blocks_slug ON content_blocks(slug);
CREATE INDEX IF NOT EXISTS idx_content_blocks_category ON content_blocks(category);

-- Content block translations - language-specific structured content
CREATE TABLE IF NOT EXISTS content_block_translations (
  id SERIAL PRIMARY KEY,
  content_block_id INTEGER REFERENCES content_blocks(id) ON DELETE CASCADE,
  language_code VARCHAR(10) REFERENCES languages(code) ON DELETE CASCADE,
  content JSONB NOT NULL,                          -- Structured translated content
  is_published BOOLEAN DEFAULT FALSE,              -- Publish control
  published_by VARCHAR(100),
  published_at TIMESTAMP,
  version INTEGER DEFAULT 1,                       -- Version control
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(content_block_id, language_code, version)
);

-- Create indexes for content block translation lookups
CREATE INDEX IF NOT EXISTS idx_content_translations_block_lang ON content_block_translations(content_block_id, language_code);
CREATE INDEX IF NOT EXISTS idx_content_translations_published ON content_block_translations(is_published) WHERE is_published = TRUE;

-- Translation cache metadata - track when namespaces were last updated
CREATE TABLE IF NOT EXISTS translation_cache_meta (
  id SERIAL PRIMARY KEY,
  namespace_id INTEGER REFERENCES translation_namespaces(id) ON DELETE CASCADE,
  language_code VARCHAR(10) REFERENCES languages(code) ON DELETE CASCADE,
  last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  etag VARCHAR(64),                                -- MD5 hash for cache validation
  key_count INTEGER DEFAULT 0,                     -- Number of keys in this namespace
  UNIQUE(namespace_id, language_code)
);

-- Create index for cache lookups
CREATE INDEX IF NOT EXISTS idx_cache_meta_namespace_lang ON translation_cache_meta(namespace_id, language_code);

-- =====================================================
-- HELPER FUNCTIONS
-- =====================================================

-- Function to update timestamps automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_languages_updated_at BEFORE UPDATE ON languages
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_translation_namespaces_updated_at BEFORE UPDATE ON translation_namespaces
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_translation_keys_updated_at BEFORE UPDATE ON translation_keys
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_translation_values_updated_at BEFORE UPDATE ON translation_values
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_content_blocks_updated_at BEFORE UPDATE ON content_blocks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_content_block_translations_updated_at BEFORE UPDATE ON content_block_translations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to update cache metadata when translations change
CREATE OR REPLACE FUNCTION update_translation_cache_meta()
RETURNS TRIGGER AS $$
DECLARE
  v_namespace_id INTEGER;
BEGIN
  -- Get namespace_id from the translation_key
  SELECT tk.namespace_id INTO v_namespace_id
  FROM translation_keys tk
  WHERE tk.id = NEW.translation_key_id;
  
  -- Update or insert cache metadata
  INSERT INTO translation_cache_meta (namespace_id, language_code, last_modified, key_count)
  VALUES (
    v_namespace_id,
    NEW.language_code,
    CURRENT_TIMESTAMP,
    (SELECT COUNT(*) FROM translation_values tv
     JOIN translation_keys tk ON tv.translation_key_id = tk.id
     WHERE tk.namespace_id = v_namespace_id AND tv.language_code = NEW.language_code)
  )
  ON CONFLICT (namespace_id, language_code)
  DO UPDATE SET
    last_modified = CURRENT_TIMESTAMP,
    key_count = (SELECT COUNT(*) FROM translation_values tv
                 JOIN translation_keys tk ON tv.translation_key_id = tk.id
                 WHERE tk.namespace_id = v_namespace_id AND tv.language_code = NEW.language_code),
    etag = MD5(CURRENT_TIMESTAMP::TEXT || RANDOM()::TEXT);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for cache invalidation
CREATE TRIGGER invalidate_translation_cache AFTER INSERT OR UPDATE ON translation_values
  FOR EACH ROW EXECUTE FUNCTION update_translation_cache_meta();

-- =====================================================
-- INITIAL DATA
-- =====================================================

-- Insert default languages
INSERT INTO languages (code, name, native_name, enabled, is_default) VALUES
  ('en', 'English', 'English', TRUE, TRUE),
  ('es', 'Spanish', 'Español', TRUE, FALSE)
ON CONFLICT (code) DO NOTHING;

-- Insert default namespaces
INSERT INTO translation_namespaces (namespace, description) VALUES
  ('common', 'Common UI elements and shared strings'),
  ('navigation', 'Navigation menu items and labels'),
  ('home', 'Home page content'),
  ('about', 'About page content'),
  ('shop', 'E-commerce shop content'),
  ('cart', 'Shopping cart content'),
  ('checkout', 'Checkout flow content'),
  ('landing', 'Landing page content'),
  ('flowers', 'National flowers page content'),
  ('pollinators', 'Pollinators page content'),
  ('education', 'Education & Community page content'),
  ('impact', 'Impact & Transparency page content'),
  ('guardians', 'Guardians page content'),
  ('test', 'Test page content'),
  ('footer', 'Footer content'),
  ('errors', 'Error messages')
ON CONFLICT (namespace) DO NOTHING;

-- =====================================================
-- VIEWS FOR EASIER QUERYING
-- =====================================================

-- View to get all translations for a namespace and language
CREATE OR REPLACE VIEW v_translations AS
SELECT
  tn.namespace,
  l.code as language_code,
  tk.key,
  tv.value,
  tv.is_approved,
  tk.default_value,
  tk.description,
  tv.updated_at
FROM translation_values tv
JOIN translation_keys tk ON tv.translation_key_id = tk.id
JOIN translation_namespaces tn ON tk.namespace_id = tn.id
JOIN languages l ON tv.language_code = l.code
WHERE l.enabled = TRUE;

-- View to find missing translations
CREATE OR REPLACE VIEW v_missing_translations AS
SELECT
  tn.namespace,
  l.code as language_code,
  tk.key,
  tk.default_value,
  tk.description
FROM translation_keys tk
CROSS JOIN languages l
JOIN translation_namespaces tn ON tk.namespace_id = tn.id
WHERE l.enabled = TRUE
  AND NOT EXISTS (
    SELECT 1 FROM translation_values tv
    WHERE tv.translation_key_id = tk.id
    AND tv.language_code = l.code
  );

-- =====================================================
-- USEFUL QUERIES (commented for reference)
-- =====================================================

-- Get all translations for 'shop' namespace in Spanish:
-- SELECT key, value FROM v_translations WHERE namespace = 'shop' AND language_code = 'es';

-- Find all missing Spanish translations:
-- SELECT * FROM v_missing_translations WHERE language_code = 'es';

-- Get cache metadata for validation:
-- SELECT * FROM translation_cache_meta WHERE namespace_id = 1 AND language_code = 'es';

-- Count translations per language:
-- SELECT language_code, COUNT(*) FROM translation_values GROUP BY language_code;

