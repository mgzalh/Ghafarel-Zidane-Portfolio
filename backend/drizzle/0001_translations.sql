CREATE TABLE IF NOT EXISTS translations (
  source_text TEXT NOT NULL,
  target_lang TEXT NOT NULL,
  translated_text TEXT NOT NULL,
  PRIMARY KEY (source_text, target_lang)
);
