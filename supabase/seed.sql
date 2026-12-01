-- Balagh reference data. Reference data only: this file never contains reports or users.
-- Safe to re-run (upserts).
--
-- Sources and verification status
--   * Casablanca's 16 communal arrondissements grouped in 8 prefectures of arrondissements
--     follow the commune's current organisation.
--     -- TODO: verify every prefecture/arrondissement row against the decree published in the
--        Bulletin officiel and the Commune de Casablanca website; this session had no access to them.
--   * Neighbourhoods are a launch seed and are all marked verified = false.
--     -- TODO: verify each neighbourhood and its arrondissement against the commune's official register.
--   * City bounds are an approximate envelope of the commune.
--     -- TODO: verify against the official commune boundary.
--   * Departments are generic municipal functions, not the commune's actual organisation chart.
--     -- TODO: verify names with the commune before launch.

insert into public.cities (id, code, labels, center_lat, center_lng, default_zoom, min_lat, min_lng, max_lat, max_lng, timezone, enabled)
values (
  'casablanca', 'CAS',
  '{"fr":"Casablanca","ar":"الدار البيضاء","ary":"كازا","en":"Casablanca"}',
  33.5731, -7.5898, 12,
  33.45, -7.76, 33.67, -7.40, -- TODO: verify (approximate envelope)
  'Africa/Casablanca', true
)
on conflict (id) do update set
  code = excluded.code, labels = excluded.labels, center_lat = excluded.center_lat, center_lng = excluded.center_lng,
  default_zoom = excluded.default_zoom, min_lat = excluded.min_lat, min_lng = excluded.min_lng,
  max_lat = excluded.max_lat, max_lng = excluded.max_lng, timezone = excluded.timezone, enabled = excluded.enabled;

-- TODO: verify (prefectures of arrondissements)
insert into public.prefectures (id, city_id, labels, sort_order) values
  ('casablanca.prefecture-casablanca-anfa', 'casablanca', '{"fr":"Casablanca-Anfa","ar":"الدار البيضاء - أنفا","ary":"الدار البيضاء - أنفا","en":"Casablanca-Anfa"}', 1),
  ('casablanca.prefecture-al-fida-mers-sultan', 'casablanca', '{"fr":"Al Fida - Mers Sultan","ar":"الفداء - مرس السلطان","ary":"الفداء - مرس السلطان","en":"Al Fida - Mers Sultan"}', 2),
  ('casablanca.prefecture-ain-sebaa-hay-mohammadi', 'casablanca', '{"fr":"Aïn Sebaâ - Hay Mohammadi","ar":"عين السبع - الحي المحمدي","ary":"عين السبع - الحي المحمدي","en":"Ain Sebaa - Hay Mohammadi"}', 3),
  ('casablanca.prefecture-ain-chock', 'casablanca', '{"fr":"Aïn Chock","ar":"عين الشق","ary":"عين الشق","en":"Ain Chock"}', 4),
  ('casablanca.prefecture-hay-hassani', 'casablanca', '{"fr":"Hay Hassani","ar":"الحي الحسني","ary":"الحي الحسني","en":"Hay Hassani"}', 5),
  ('casablanca.prefecture-ben-msick', 'casablanca', '{"fr":"Ben M''Sick","ar":"ابن مسيك","ary":"ابن مسيك","en":"Ben M''Sick"}', 6),
  ('casablanca.prefecture-moulay-rachid', 'casablanca', '{"fr":"Moulay Rachid","ar":"مولاي رشيد","ary":"مولاي رشيد","en":"Moulay Rachid"}', 7),
  ('casablanca.prefecture-sidi-bernoussi', 'casablanca', '{"fr":"Sidi Bernoussi","ar":"سيدي البرنوصي","ary":"سيدي البرنوصي","en":"Sidi Bernoussi"}', 8)
on conflict (id) do update set labels = excluded.labels, sort_order = excluded.sort_order;

-- TODO: verify (arrondissements and their prefecture)
insert into public.arrondissements (id, city_id, prefecture_id, labels, sort_order) values
  ('casablanca.anfa', 'casablanca', 'casablanca.prefecture-casablanca-anfa', '{"fr":"Anfa","ar":"أنفا","ary":"أنفا","en":"Anfa"}', 1),
  ('casablanca.maarif', 'casablanca', 'casablanca.prefecture-casablanca-anfa', '{"fr":"Maârif","ar":"المعاريف","ary":"المعاريف","en":"Maarif"}', 2),
  ('casablanca.sidi-belyout', 'casablanca', 'casablanca.prefecture-casablanca-anfa', '{"fr":"Sidi Belyout","ar":"سيدي بليوط","ary":"سيدي بليوط","en":"Sidi Belyout"}', 3),
  ('casablanca.al-fida', 'casablanca', 'casablanca.prefecture-al-fida-mers-sultan', '{"fr":"Al Fida","ar":"الفداء","ary":"الفداء","en":"Al Fida"}', 4),
  ('casablanca.mers-sultan', 'casablanca', 'casablanca.prefecture-al-fida-mers-sultan', '{"fr":"Mers Sultan","ar":"مرس السلطان","ary":"مرس السلطان","en":"Mers Sultan"}', 5),
  ('casablanca.ain-sebaa', 'casablanca', 'casablanca.prefecture-ain-sebaa-hay-mohammadi', '{"fr":"Aïn Sebaâ","ar":"عين السبع","ary":"عين السبع","en":"Ain Sebaa"}', 6),
  ('casablanca.hay-mohammadi', 'casablanca', 'casablanca.prefecture-ain-sebaa-hay-mohammadi', '{"fr":"Hay Mohammadi","ar":"الحي المحمدي","ary":"الحي المحمدي","en":"Hay Mohammadi"}', 7),
  ('casablanca.roches-noires', 'casablanca', 'casablanca.prefecture-ain-sebaa-hay-mohammadi', '{"fr":"Roches Noires","ar":"الصخور السوداء","ary":"الصخور السوداء (روش نوار)","en":"Roches Noires"}', 8),
  ('casablanca.ain-chock', 'casablanca', 'casablanca.prefecture-ain-chock', '{"fr":"Aïn Chock","ar":"عين الشق","ary":"عين الشق","en":"Ain Chock"}', 9),
  ('casablanca.hay-hassani', 'casablanca', 'casablanca.prefecture-hay-hassani', '{"fr":"Hay Hassani","ar":"الحي الحسني","ary":"الحي الحسني","en":"Hay Hassani"}', 10),
  ('casablanca.ben-msick', 'casablanca', 'casablanca.prefecture-ben-msick', '{"fr":"Ben M''Sick","ar":"ابن مسيك","ary":"ابن مسيك","en":"Ben M''Sick"}', 11),
  ('casablanca.sbata', 'casablanca', 'casablanca.prefecture-ben-msick', '{"fr":"Sbata","ar":"سباتة","ary":"سباتة","en":"Sbata"}', 12),
  ('casablanca.moulay-rachid', 'casablanca', 'casablanca.prefecture-moulay-rachid', '{"fr":"Moulay Rachid","ar":"مولاي رشيد","ary":"مولاي رشيد","en":"Moulay Rachid"}', 13),
  ('casablanca.sidi-othmane', 'casablanca', 'casablanca.prefecture-moulay-rachid', '{"fr":"Sidi Othmane","ar":"سيدي عثمان","ary":"سيدي عثمان","en":"Sidi Othmane"}', 14),
  ('casablanca.sidi-bernoussi', 'casablanca', 'casablanca.prefecture-sidi-bernoussi', '{"fr":"Sidi Bernoussi","ar":"سيدي البرنوصي","ary":"سيدي البرنوصي","en":"Sidi Bernoussi"}', 15),
  ('casablanca.sidi-moumen', 'casablanca', 'casablanca.prefecture-sidi-bernoussi', '{"fr":"Sidi Moumen","ar":"سيدي مومن","ary":"سيدي مومن","en":"Sidi Moumen"}', 16)
on conflict (id) do update set prefecture_id = excluded.prefecture_id, labels = excluded.labels, sort_order = excluded.sort_order;

insert into public.neighborhoods (id, arrondissement_id, labels, verified) values
  ('casablanca.anfa.ain-diab', 'casablanca.anfa', '{"fr":"Aïn Diab","ar":"عين الذياب","ary":"عين الذياب","en":"Ain Diab"}', false), -- TODO: verify
  ('casablanca.anfa.anfa-superieur', 'casablanca.anfa', '{"fr":"Anfa Supérieur","ar":"أنفا العليا","ary":"أنفا العليا","en":"Anfa Superieur"}', false), -- TODO: verify
  ('casablanca.anfa.bourgogne', 'casablanca.anfa', '{"fr":"Bourgogne","ar":"بوركون","ary":"بوركون","en":"Bourgogne"}', false), -- TODO: verify
  ('casablanca.maarif.maarif', 'casablanca.maarif', '{"fr":"Maârif","ar":"المعاريف","ary":"المعاريف","en":"Maarif"}', false), -- TODO: verify
  ('casablanca.maarif.palmier', 'casablanca.maarif', '{"fr":"Palmier","ar":"النخيل","ary":"النخيل","en":"Palmier"}', false), -- TODO: verify
  ('casablanca.maarif.oasis', 'casablanca.maarif', '{"fr":"Oasis","ar":"الواحة","ary":"الواحة","en":"Oasis"}', false), -- TODO: verify
  ('casablanca.sidi-belyout.centre-ville', 'casablanca.sidi-belyout', '{"fr":"Centre-ville","ar":"وسط المدينة","ary":"وسط المدينة","en":"City Centre"}', false), -- TODO: verify
  ('casablanca.sidi-belyout.ancienne-medina', 'casablanca.sidi-belyout', '{"fr":"Ancienne Médina","ar":"المدينة القديمة","ary":"المدينة القديمة","en":"Old Medina"}', false), -- TODO: verify
  ('casablanca.al-fida.derb-sultan', 'casablanca.al-fida', '{"fr":"Derb Sultan","ar":"درب السلطان","ary":"درب السلطان","en":"Derb Sultan"}', false), -- TODO: verify
  ('casablanca.mers-sultan.habous', 'casablanca.mers-sultan', '{"fr":"Habous","ar":"الأحباس","ary":"الحبوس","en":"Habous"}', false), -- TODO: verify
  ('casablanca.hay-mohammadi.carrieres-centrales', 'casablanca.hay-mohammadi', '{"fr":"Carrières Centrales","ar":"كاريان سنطرال","ary":"كاريان سنطرال","en":"Carrieres Centrales"}', false), -- TODO: verify
  ('casablanca.roches-noires.belvedere', 'casablanca.roches-noires', '{"fr":"Belvédère","ar":"بلفدير","ary":"بلفدير","en":"Belvedere"}', false), -- TODO: verify
  ('casablanca.ain-chock.californie', 'casablanca.ain-chock', '{"fr":"Californie","ar":"كاليفورنيا","ary":"كاليفورنيا","en":"Californie"}', false), -- TODO: verify
  ('casablanca.ain-chock.sidi-maarouf', 'casablanca.ain-chock', '{"fr":"Sidi Maârouf","ar":"سيدي معروف","ary":"سيدي معروف","en":"Sidi Maarouf"}', false), -- TODO: verify
  ('casablanca.hay-hassani.oulfa', 'casablanca.hay-hassani', '{"fr":"Oulfa","ar":"الألفة","ary":"الألفة","en":"Oulfa"}', false), -- TODO: verify
  ('casablanca.hay-hassani.lissasfa', 'casablanca.hay-hassani', '{"fr":"Lissasfa","ar":"ليساسفة","ary":"ليساسفة","en":"Lissasfa"}', false), -- TODO: verify
  ('casablanca.sidi-bernoussi.al-qods', 'casablanca.sidi-bernoussi', '{"fr":"Hay Al Qods","ar":"حي القدس","ary":"حي القدس","en":"Hay Al Qods"}', false) -- TODO: verify
on conflict (id) do update set arrondissement_id = excluded.arrondissement_id, labels = excluded.labels;

-- TODO: verify (department names with the commune)
insert into public.departments (id, labels, sort_order) values
  ('roads', '{"fr":"Voirie","ar":"مصلحة الطرق","ary":"مصلحة الطرقان","en":"Roads"}', 1),
  ('public-lighting', '{"fr":"Éclairage public","ar":"الإنارة العمومية","ary":"الضو العمومي","en":"Public lighting"}', 2),
  ('cleanliness', '{"fr":"Propreté","ar":"مصلحة النظافة","ary":"النظافة","en":"Cleanliness"}', 3),
  ('water-sanitation', '{"fr":"Eau et assainissement","ar":"الماء والتطهير","ary":"الما والواد الحار","en":"Water and sanitation"}', 4),
  ('traffic', '{"fr":"Circulation et signalisation","ar":"السير والجولان والتشوير","ary":"السير والإشارات","en":"Traffic and signage"}', 5),
  ('green-spaces', '{"fr":"Espaces verts","ar":"المساحات الخضراء","ary":"المساحات الخضرا","en":"Green spaces"}', 6),
  ('public-equipment', '{"fr":"Équipements publics","ar":"التجهيزات العمومية","ary":"التجهيزات ديال الحومة","en":"Public equipment"}', 7),
  ('administrative-police', '{"fr":"Police administrative","ar":"الشرطة الإدارية","ary":"الشرطة الإدارية","en":"Administrative police"}', 8),
  ('general-services', '{"fr":"Services généraux","ar":"المصالح العامة","ary":"المصالح العامة","en":"General services"}', 9)
on conflict (id) do update set labels = excluded.labels, sort_order = excluded.sort_order;

insert into public.categories (id, labels, icon, default_department_id, sort_order) values
  ('roads', '{"fr":"Chaussée et nids-de-poule","ar":"الطرق والحفر","ary":"الطرقان والحفر","en":"Roads and potholes"}', 'construction', 'roads', 1),
  ('lighting', '{"fr":"Éclairage public","ar":"الإنارة العمومية","ary":"الضو ديال الزنقة","en":"Street lighting"}', 'lightbulb', 'public-lighting', 2),
  ('waste', '{"fr":"Déchets et propreté","ar":"النفايات والنظافة","ary":"الزبل والنظافة","en":"Waste and cleanliness"}', 'trash-2', 'cleanliness', 3),
  ('water', '{"fr":"Fuite d''eau","ar":"تسرب الماء","ary":"الما كيضيع","en":"Water leak"}', 'droplets', 'water-sanitation', 4),
  ('sewage', '{"fr":"Assainissement","ar":"التطهير السائل","ary":"الواد الحار","en":"Sewage"}', 'waves', 'water-sanitation', 5),
  ('sidewalks', '{"fr":"Trottoirs","ar":"الأرصفة","ary":"الطروطوار","en":"Pavements"}', 'footprints', 'roads', 6),
  ('traffic', '{"fr":"Feux et signalisation","ar":"إشارات المرور","ary":"الفيرو والإشارات","en":"Traffic lights and signs"}', 'traffic-cone', 'traffic', 7),
  ('green-spaces', '{"fr":"Parcs et espaces verts","ar":"الحدائق والمساحات الخضراء","ary":"الجرادي والمساحات الخضرا","en":"Parks and green spaces"}', 'trees', 'green-spaces', 8),
  ('public-equipment', '{"fr":"Mobilier et équipements","ar":"التجهيزات العمومية","ary":"البنكات ولعب الدراري","en":"Street furniture and equipment"}', 'armchair', 'public-equipment', 9),
  ('noise', '{"fr":"Bruit et nuisances","ar":"الضجيج والإزعاج","ary":"الصداع والإزعاج","en":"Noise and nuisance"}', 'volume-2', 'administrative-police', 10),
  ('other', '{"fr":"Autre problème","ar":"مشكلة أخرى","ary":"حاجة أخرى","en":"Other issue"}', 'circle-help', 'general-services', 11)
on conflict (id) do update set labels = excluded.labels, icon = excluded.icon,
  default_department_id = excluded.default_department_id, sort_order = excluded.sort_order;
