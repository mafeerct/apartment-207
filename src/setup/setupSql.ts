/** The one text people paste in Supabase: checks both accounts exist, builds everything, and says who is who. */
export type Home = { nameOne: string; emailOne: string; nameTwo: string; emailTwo: string; tz: string; opensAt: string }

export const sqlText = (s: string) => `'${s.trim().replace(/'/g, "''")}'`

/** Goes first: stops before changing anything if either account is missing. */
export function sqlBefore(h: Home): string {
  const e1 = `lower(${sqlText(h.emailOne)})`
  const e2 = `lower(${sqlText(h.emailTwo)})`
  return [
    `-- Apartment 207: everything in one go`,
    `do $check$`,
    `begin`,
    `  if (select count(distinct lower(email)) from auth.users where lower(email) in (${e1}, ${e2})) < 2 then`,
    `    raise exception 'Nothing was changed. First create both accounts (step 2) with the same two emails you typed on the page.';`,
    `  end if;`,
    `end`,
    `$check$;`,
  ].join('\n')
}

/** "2026-12-25T20:00" (from the page) → "2026-12-25 20:00" */
export const opensText = (h: Home) => h.opensAt.replace('T', ' ').slice(0, 16)

/** The day and time presents open. Also enough on its own to change it later. */
export function sqlOpens(h: Home): string {
  return [
    `-- presents open on ${opensText(h)}, ${h.tz} time`,
    `create or replace function public.christmas_has_come()`,
    `returns boolean language sql stable set search_path = ''`,
    `as $$ select now() >= (timestamp ${sqlText(opensText(h) + ':00')} at time zone ${sqlText(h.tz)}) $$;`,
  ].join('\n')
}

/** Goes last: sets the opening moment, links the two accounts and shows both names. */
export function sqlAfter(h: Home): string {
  return [
    sqlOpens(h),
    ``,
    `insert into public.members (user_id, person, display_name)`,
    `select id, 'one', ${sqlText(h.nameOne)} from auth.users where lower(email) = lower(${sqlText(h.emailOne)});`,
    `insert into public.members (user_id, person, display_name)`,
    `select id, 'two', ${sqlText(h.nameTwo)} from auth.users where lower(email) = lower(${sqlText(h.emailTwo)});`,
    ``,
    `-- you should see your two names`,
    `select display_name as home_sweet_home from public.members order by person;`,
  ].join('\n')
}

export function buildSetupSql(raw: string, h: Home): string {
  return [sqlBefore(h), raw, sqlAfter(h)].join('\n\n')
}
