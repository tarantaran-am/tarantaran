-- A published invitation for e2e/offline.spec.ts, two months ahead so the page shows the countdown
-- and the answer form. CI runs this against its throwaway database only, after the migrations.
insert into accounts (id, email, name, role, locale)
values ('e2e-couple', 'e2e@example.com', 'E2E', 'couple', 'en')
on conflict (id) do nothing;

insert into invitations (account_id, slug, is_published, template, language, partner_one, partner_two, starts_at, venue_name, updated_at)
values ('e2e-couple', 'e2e-offline', true, 'classic', 'en', 'Aram', 'Lilit', now() + interval '60 days', 'Test Hall', now())
on conflict (slug) do nothing;

-- A published vendor for e2e/outbox.spec.ts: a request to it made without a connection. Built into a
-- static page, as the catalog's vendors are, since the build runs after this.
insert into vendors (slug, name_ru, description_ru, category, marzes)
values ('e2e-vendor', 'E2E Hall', 'Зал для проверки заявок.', 'venues', '{yerevan}')
on conflict (slug) do nothing;
