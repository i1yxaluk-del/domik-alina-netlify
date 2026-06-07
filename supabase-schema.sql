-- Гостевой дом «АЛиНА» — Supabase SQL Schema
-- Выполнить в Supabase Dashboard → SQL Editor

-- Таблицы
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_admin BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leads (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    email VARCHAR(255),
    guests INTEGER,
    date_from VARCHAR(32),
    date_to VARCHAR(32),
    message TEXT,
    source VARCHAR(64) DEFAULT 'landing',
    status VARCHAR(32) DEFAULT 'new',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS landing_content (
    id SERIAL PRIMARY KEY,
    key VARCHAR(64) UNIQUE NOT NULL,
    value TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blocked_dates (
    id SERIAL PRIMARY KEY,
    day DATE UNIQUE NOT NULL,
    note VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Storage bucket для uploads
INSERT INTO storage.buckets (id, name, public)
VALUES ('uploads', 'uploads', true)
ON CONFLICT (id) DO NOTHING;

-- Разрешить публичное чтение из bucket
CREATE POLICY "Public read uploads" ON storage.objects
    FOR SELECT USING (bucket_id = 'uploads');

-- Разрешить сервисную запись
CREATE POLICY "Service write uploads" ON storage.objects
    FOR INSERT WITH CHECK (bucket_id = 'uploads');

CREATE POLICY "Service delete uploads" ON storage.objects
    FOR DELETE USING (bucket_id = 'uploads');

-- Админ (логин: admin, пароль: Alina-7M8q-2026)
-- хеш будет создан автоматически при первом запуске через seed

-- Контент по умолчанию
INSERT INTO landing_content (key, value) VALUES
    ('hero.title', 'Гостевой дом «АЛиНА»'),
    ('hero.subtitle', 'Приглашаем Вас отдохнуть в посёлке Кучугуры: песчаный берег, ласковое тёплое море, тихий двор, бассейн и 5 комфортных номеров с удобствами.'),
    ('hero.cta', 'Забронировать отдых'),
    ('about.title', 'Отдых у тёплого Азовского моря'),
    ('about.text', 'Приглашаем Вас отдохнуть в посёлке Кучугуры в гостевом доме «АЛиНА». До песчаного пляжа около 400 метров — примерно 10 минут спокойной прогулки. Рядом нет шумных заведений, зато рядом магазины, столовые, кафе, рынок, аптека, банкомат, парки и аттракционы.'),
    ('rooms.title', '5 комфортных номеров'),
    ('rooms.text', 'Номера с удобствами: душ/туалет, телевизор, кондиционер или сплит-система. Возле каждого номера — своя обеденная зона.'),
    ('amenities.title', 'Что есть для гостей'),
    ('amenities.items', '400 м до пляжа;Песчаный берег;Автостоянка;Бассейн;Интернет в номерах;Телевизоры;Детская площадка;Беседка с мангалом;Можно с детьми любого возраста;Гладильная доска и утюг;Общая кухня;Стирка платно;Прокат коляски платно;Трансфер;Грязевой лечебный вулкан рядом;Минеральные источники рядом'),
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
    ('bookings.open', 'true'),
    ('bookings.closed_message', 'В настоящее время мы не принимаем гостей. Пожалуйста, попробуйте позже или свяжитесь по телефону.'),
    ('footer.note', '© Гостевой дом «Алина». Кучугуры, Азовское море.')
ON CONFLICT (key) DO NOTHING;
