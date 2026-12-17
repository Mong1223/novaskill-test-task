# Тестовое задание: лендинг-отчёт и Telegram-бот

## Задача №1 — лендинг-отчёт NovaSkill
Интерактивный одностраничный дашборд: стоит ли переходить от аутсорсингового отдела продаж к собственной команде и какой штат нужен.

- Код: [`landing/`](landing) — HTML, CSS, JS, графики на Chart.js, без сборки.
- Публикуется на GitHub Pages автоматически при пуше в `main` ([workflow](.github/workflows/pages.yml)).
- Локально: открыть `landing/index.html` через любой статический сервер, например `python -m http.server -d landing`.

## Задача №2 — Telegram-бот → Google Таблица
Бот принимает email и записывает его на лист «Задача 2» Google Таблицы.

- Код: [`chatbot/Code.gs`](chatbot/Code.gs) — Google Apps Script (опрос Telegram по триггеру).
- Инструкция по запуску: [`chatbot/README.md`](chatbot/README.md).
- Токен бота хранится в свойствах скрипта, в репозитории его нет.
