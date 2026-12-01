/**
 * Rule 6: members younger than the super-admin's "minimum age for profile visibility" (default 13)
 * are never shown to other members or the public. Pure functions here (easy to test); the SQL helper
 * lets list queries drop hidden members on the server.
 *
 * Only the year of birth is stored, so we are conservative: someone born in year Y is treated as
 * (thisYear - Y - 1) years old, the youngest they could be. Unknown year of birth = hidden.
 */
import { sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

export const DEFAULT_PROFILE_MIN_AGE = 13;
export const NEUTRAL_LABEL = "CYON member";

export type Subject = { id: string; birthYear: number | null; profileHidden?: boolean | null };
export type ViewerLike = { id: string } | null | undefined;

/** Youngest age the person could be this year (null when unknown). */
export function minPossibleAge(birthYear: number | null | undefined, now = new Date()): number | null {
  if (!birthYear) return null;
  return now.getFullYear() - birthYear - 1;
}

/** Latest year of birth whose profile can be shown with this threshold. */
export function latestVisibleBirthYear(minAge: number, now = new Date()): number {
  return now.getFullYear() - minAge - 1;
}

/** Old enough to be shown at all (ignores moderator hides and who is looking). */
export function meetsMinAge(birthYear: number | null | undefined, minAge: number, now = new Date()): boolean {
  if (minAge <= 0) return true;
  const a = minPossibleAge(birthYear, now);
  return a !== null && a >= minAge;
}

/** Can `viewer` see `subject`'s profile, name and picture on member-facing pages? Self always can. */
export function canSeeProfile(subject: Subject, viewer: ViewerLike, minAge: number, now = new Date()): boolean {
  if (viewer && viewer.id === subject.id) return true;
  if (subject.profileHidden) return false;
  return meetsMinAge(subject.birthYear, minAge, now);
}

export type PublicPerson = { id: string | null; username: string | null; displayName: string; avatarImage: string | null; hidden: boolean };

/** What a byline, member list or search result may show about a person. */
export function publicPerson(
  u: Subject & { username: string; displayName: string; avatarImage: string | null },
  viewer: ViewerLike, minAge: number, now = new Date(),
): PublicPerson {
  if (canSeeProfile(u, viewer, minAge, now)) return { id: u.id, username: u.username, displayName: u.displayName, avatarImage: u.avatarImage, hidden: false };
  return { id: null, username: null, displayName: NEUTRAL_LABEL, avatarImage: null, hidden: true };
}

/** SQL condition: the user row (birth_year / profile_hidden columns) may be listed for others. */
export function visibleProfileSql(birthYear: AnyPgColumn | SQL, profileHidden: AnyPgColumn | SQL, minAge: number, now = new Date()): SQL {
  if (minAge <= 0) return sql`${profileHidden} = false`;
  return sql`(${birthYear} is not null and ${birthYear} <= ${latestVisibleBirthYear(minAge, now)} and ${profileHidden} = false)`;
}
