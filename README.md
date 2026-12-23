# Почасовое бронирование отеля

[Открыть демо](https://spellbournedz.github.io/hourly-hotel-booking/) · [Макеты в Figma](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=42-1054) · [Руководство по внедрению](docs/INTEGRATION.md)

Адаптивный модуль выбора дат, времени и состава гостей. Поддерживает заезд и выезд в один день, переход через полночь и бронирование на несколько суток. Стоимость пересчитывается сразу. «Готово» закрывает панель. «Подобрать номер» показывает состояния наведения и нажатия, без перехода и отправки данных.

## Состояния в Figma

| Элемент | Макеты |
| --- | --- |
| Форма | [Адаптивные версии](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=21-907) · [Состояния кнопок и панелей](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=46-1059) |
| Даты | [Выбор дня](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=17-30) · [Период](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=17-646) |
| Время | [Часы](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=17-363) · [Выезд](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=17-435) · [Тариф](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=17-509) · [Несколько дней](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=17-583) |
| Гости | [Взрослые](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=47-1937) · [Дети](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=47-2007) · [Редактирование возраста](https://www.figma.com/design/2cOJ3BQ58nVictZMqIcztt/Booking?node-id=47-2090) |

## Быстрый запуск

```sh
git clone https://github.com/SpellbourneDZ/hourly-hotel-booking.git
cd hourly-hotel-booking
python -m http.server 8765 --bind 127.0.0.1
```

Откройте [локальную страницу](http://127.0.0.1:8765/). Подойдёт любой статический HTTP-сервер. Шрифты, иконки, адаптированная сборка DialKit и календарь Eased хранятся в репозитории. Для запуска демо npm не требуется.

## Подключение поиска

После загрузки страницы вызовите `window.getBookingSelection()`. Функция возвращает новый объект с текущим выбором. В приложении можно подключить такой обработчик.

```js
document.querySelector('.booking-button').addEventListener('click', () => {
  const selection = window.getBookingSelection();
  console.log(selection); // Здесь подключите поиск номеров в своём приложении.
});
```

```json
{
  "checkInDate": "2026-12-22",
  "checkOutDate": "2026-12-22",
  "checkInTime": "12:00",
  "checkOutTime": "17:00",
  "durationHours": 5,
  "adults": 2,
  "childrenAges": [0, 7],
  "priceRub": 2150
}
```

Возраст 0 означает «До 1 года». Даты и время передаются без часового пояса. При интеграции проверьте доступность, часовой пояс отеля, ограничения на размещение и итоговую стоимость на сервере. Демо не хранит данные после перезагрузки.

## Разработка

Разметка и стили находятся в [index.html](index.html), расчёты и состояния в [booking.js](booking.js), прокрутка часов и возраста в [booking-clock.js](booking-clock.js). [Инструкция для разработчика](docs/INTEGRATION.md) описывает состояния, адаптивную вёрстку, сборку календаря, зависимости и проверки.

GitHub Pages публикует корень ветки `main`. После правок календаря закоммитьте и исходники, и пересобранный `vendor/eased/calendar.js`. Условия использования сторонних библиотек и шрифтов приведены в [разделе о лицензиях](docs/INTEGRATION.md#библиотеки-и-лицензии).
