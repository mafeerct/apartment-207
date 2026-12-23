/** The one text people paste in Supabase: checks both accounts exist, builds everything, and says who is who. */
export type Home = { nameOne: string; emailOne: string; nameTwo: string; emailTwo: string; tz: string }

const sqlText = (s: string) => `'${s.trim().replace(/'/g, "''")}'`

export function buildSetupSql(raw: string, h: Home): string {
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
    ``,
    raw.split("'America/New_York'").join(sqlText(h.tz)),
    ``,
    `insert into public.members (user_id, person, display_name)`,
    `select id, 'one', ${sqlText(h.nameOne)} from auth.users where lower(email) = ${e1};`,
    `insert into public.members (user_id, person, display_name)`,
    `select id, 'two', ${sqlText(h.nameTwo)} from auth.users where lower(email) = ${e2};`,
    ``,
    `-- you should see your two names`,
    `select display_name as home_sweet_home from public.members order by person;`,
  ].join('\n')
}
