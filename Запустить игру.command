#!/bin/zsh
cd -- "${0:A:h}"
if ! command -v node >/dev/null; then
  print 'Для запуска нужен Node.js 22 или новее. Установите его с https://nodejs.org'
  read '?Нажмите Enter для выхода'; exit 1
fi
if [[ ! -d node_modules/ws || ! -d node_modules/qrcode ]]; then
  npm ci || exit 1
fi
print "Организатор: http://127.0.0.1:${ADMIN_PORT:-3000}"
print "Экран: http://127.0.0.1:${ADMIN_PORT:-3000}/screen"
print 'Для остановки нажмите Control+C в этом окне.'
npm start
