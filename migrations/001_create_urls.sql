CREATE SCHEMA url_shortener;

CREATE TABLE url_shortener.urls (
    short_code varchar(11) COLLATE "C" PRIMARY KEY,
    original_url text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT urls_short_code_format CHECK (short_code ~ '^[0-9A-Za-z]{1,11}$'),
    CONSTRAINT urls_original_url_not_empty CHECK (length(original_url) > 0)
);
