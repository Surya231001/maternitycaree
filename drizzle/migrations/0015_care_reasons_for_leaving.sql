-- Two real reasons were missing from the invented example: a safety referral and the family's choice.
-- The 108 who left, and the 52 the hospital can act on, stay the same. Only the other 56 are split differently.
update public.cc_past_pregnancies set left_reason = case
  when id<=204 then 'parents_home' when id<=216 then 'referred' when id<=226 then 'cost'
  when id<=232 then 'family' when id<=236 then 'distance' else 'unknown' end
 where id between 185 and 240;
