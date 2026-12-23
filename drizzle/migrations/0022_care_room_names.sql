-- The demo is one hospital, so the two places are rooms inside it, not separate clinics. Names only.
update public.cc_day_status set name='Check-up room 1' where id='clinic-main' and name='Antenatal clinic';
update public.cc_day_status set name='Check-up room 2' where id='clinic-town' and name='Town clinic';
update public.cc_appointments set location='Check-up room 1, first floor' where location='Antenatal clinic, first floor';
