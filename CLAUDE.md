# Parrel Development Guidelines

**Stack**: Next.js + Supabase + Tailwind CSS

**Migrations**: Use numbered SQL files in strict sequence (001_, 002_, etc.) in `supabase/migrations/` with naming format `NNN_description.sql`. Before creating a migration, list the folder, read the leading number of each file name as an integer (never sort by text), and use the highest number plus one, with no gaps, padded to at least 3 digits

**Code**: Only touch files involved. Test with `npm run dev`. No destructive SQL without review.
