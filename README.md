# Moscow Weather Card

[![Made with ChatGPT](https://img.shields.io/badge/Made%20with-ChatGPT-10A37F?style=flat&logo=openai&logoColor=white)](https://chatgpt.com/)
[![release](https://img.shields.io/github/v/release/Semerk/ha-MoscowWeatherCard?style=flat)](https://github.com/Semerk/ha-MoscowWeatherCard/releases)
[![HACS](https://img.shields.io/badge/HACS-Custom-41BDF5?style=flat)](https://hacs.xyz/)

Анимированная карточка погоды для Home Assistant с панорамой Москвы в стиле пиксель-арт

## Возможности

- Анимированная панорама Москвы
- Динамические погодные эффекты
- Смена дня и ночи
- Сезонные изменения окружения
- Праздничные украшения и салюты
- Почасовой прогноз погоды
- Поддержка Яндекс Погоды

## Установка через HACS

1. Откройте HACS в Home Assistant
2. Нажмите на три точки в правом верхнем углу
3. Выберите «Пользовательские репозитории» (Custom repositories)
4. Добавьте ссылку на данный репозиторий
5. Выберите категорию "Панель" (Dashboard)
6. Найдите Moscow Weather Card в списке доступных карточек
7. Нажмите «Скачать»
8. Обновите страницу Home Assistant

## Требования

Для корректной работы карточки необходимо установить и настроить интеграцию [Яндекс Погода для Home Assistant](https://github.com/yandex/pogoda-home-assistant). 

Интеграция используется в качестве источника метеорологических данных, необходимых для отображения текущих погодных условий, температуры и почасового прогноза, а также для автоматического выбора соответствующих погодных анимаций.

Карточка самостоятельно не обращается к API Яндекс Погоды, а получает данные через сущности Home Assistant.

## Обновление

Новые версии карточки будут доступны через HACS после публикации соответствующих релизов на GitHub
