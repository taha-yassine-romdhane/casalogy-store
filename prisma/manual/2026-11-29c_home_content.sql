-- Home page content for the redesign. Content only (no structure change); every value
-- stays editable afterwards in Admin > Content. Safe to run more than once.
--   docker exec -i casalogy-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < prisma/manual/2026-11-29c_home_content.sql

-- Hero: new headline, text, button and photo
UPDATE "hero_sections" SET
  "title"      = 'Feel good through every shift.',
  "subtitle"   = 'Comfort-first scrubs and lab coats made locally for medical students and healthcare professionals who do their best work every day.',
  "buttonText" = 'Shop the collection',
  "buttonLink" = '/shop',
  "mediaType"  = 'image',
  "mediaUrl"   = '/hero-team.jpg',
  "updatedAt"  = NOW()
WHERE "isActive" = true;

-- Featured collections: display names, descriptions and order from the design.
-- Only fills titles and descriptions that are still empty.
UPDATE "featured_categories" fc SET
  "title"       = COALESCE(NULLIF(fc."title", ''), v.title),
  "description" = COALESCE(NULLIF(fc."description", ''), v.description),
  "sortOrder"   = v.sort_order,
  "updatedAt"   = NOW()
FROM "categories" c
JOIN (VALUES
  ('lab-coats',     'Lab Coats',       'Clean lines, practical pockets, and comfortable fits for long clinical days.', 1),
  ('fmt-product',   'FMT Collection',  'Everyday scrubs developed with healthcare professionals in mind.',             2),
  ('women-scrubs',  'Women''s Scrubs', 'Flattering, flexible styles with the coverage and storage you need.',          3),
  ('sporty-scrubs', 'Sporty Scrubs',   'Technical comfort and modern silhouettes for shifts that never slow down.',    4),
  ('scrubs',        'All Scrubs',      'Every scrub style we make, in one place.',                                     5),
  ('underscrubs',   'Underscrubs',     'Breathable layers designed to be worn under your scrubs.',                     6),
  ('accessories',   'Accessories',     'Small essentials that complete your professional look.',                       7)
) AS v(slug, title, description, sort_order) ON v.slug = c."slug"
WHERE fc."categoryId" = c."id";
