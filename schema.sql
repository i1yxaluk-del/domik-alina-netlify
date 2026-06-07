-- Гостевой дом «АЛиНА» — схема для Netlify PostgreSQL (Neon)
-- Выполните этот SQL один раз через Netlify Database Agent или psql

CREATE TABLE IF NOT EXISTS users (
  login VARCHAR(100) PRIMARY KEY,
  password_hash VARCHAR(200) NOT NULL
);

CREATE TABLE IF NOT EXISTS content (
  key VARCHAR(200) PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS leads (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  email VARCHAR(200),
  guests INTEGER,
  date_from DATE,
  date_to DATE,
  message TEXT,
  status VARCHAR(50) DEFAULT 'new',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blocked_dates (
  date DATE PRIMARY KEY,
  note VARCHAR(500),
  source VARCHAR(50) DEFAULT 'manual'
);

-- Админ (пароль: Alina-7M8q-2026)
INSERT INTO users (login, password_hash)
VALUES ('admin', '$2b$10$30F8TbxY8VSLYVT9R4x9X./rn1WBrcMEl/JKjvnB5vERmm5ZJtRPO')
ON CONFLICT (login) DO NOTHING;

-- Контент по умолчанию
INSERT INTO content (key, value) VALUES
  ('hero.title', 'Гостевой дом «АЛиНА»'),
  ('hero.subtitle', 'Приглашаем Вас отдохнуть в посёлке Кучугуры: песчаный берег, ласковое тёплое море, тихий двор, бассейн и 5 комфортных номеров с удобствами.'),
  ('hero.cta', 'Забронировать отдых'),
  ('about.title', 'Отдых у тёплого Азовского моря'),
  ('about.text', 'Приглашаем Вас отдохнуть в посёлке Кучугуры в гостевом доме «АЛиНА». До песчаного пляжа около 400 метров — примерно 10 минут спокойной прогулки.'),
  ('rooms.title', '5 комфортных номеров'),
  ('rooms.text', 'Номера с удобствами: душ/туалет, телевизор, кондиционер или сплит-система. Возле каждого номера — своя обеденная зона.'),
  ('amenities.title', 'Что есть для гостей'),
  ('amenities.items', '400 м до пляжа;Песчаный берег;Автостоянка;Бассейн;Интернет в номерах;Телевизоры;Детская площадка;Беседка с мангалом;Можно с детьми любого возраста;Общая кухня;Трансфер'),
  ('gallery.title', 'Фото гостевого дома'),
  ('location.title', 'Кучугуры, Азовское море'),
  ('location.address', 'ул. Рабочая, 38, Кучугуры, Краснодарский край'),
  ('location.note', 'Песчаный берег, ласковое тёплое море, рядом грязевой лечебный вулкан и минеральные источники.'),
  ('contacts.title', 'Связаться и забронировать'),
  ('contacts.owner_name', 'Лукьянченко Александр Викторович'),
  ('contacts.owner_role', 'Александр, руководитель гостевого дома'),
  ('contacts.phone', '+7 918 212-96-01'),
  ('contacts.vk', 'https://vk.com/gostevoy_domalina'),
  ('contacts.vk_personal', 'https://vk.ru/id135593764'),
  ('contacts.owner_photo', '/media/owner/01.png'),
  ('media.settings', '{}'),
  ('footer.note', '© Гостевой дом «Алина». Кучугуры, Азовское море.'),
  ('bookings.open', 'true'),
  ('bookings.closed_message', 'В настоящее время мы не принимаем гостей. Пожалуйста, попробуйте позже или свяжитесь по телефону.')
ON CONFLICT (key) DO NOTHING;
