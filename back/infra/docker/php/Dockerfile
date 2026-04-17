ARG PHP_VERSION=8.4.14-fpm-alpine3.22
ARG NGINX_VERSION=1.29.3-alpine3.22
ARG COMPOSER_VERSION=2.8.12

# PHP CONTAINER
FROM composer:${COMPOSER_VERSION} AS composer
FROM itroom/php:${PHP_VERSION} AS builder
ARG BUILD_PATH=.
USER root

# GD INSTALLATION
RUN apk add --no-cache findutils gd freetype libpng libjpeg-turbo freetype-dev libpng-dev libjpeg-turbo-dev perl && \
  docker-php-ext-configure gd --with-freetype --with-jpeg && \
  NPROC=$(grep -c ^processor /proc/cpuinfo 2>/dev/null || 1) && \
  docker-php-ext-install -j${NPROC} gd && \
  apk del --no-cache freetype-dev libpng-dev libjpeg-turbo-dev

RUN apk add --no-cache --update icu icu-dev icu-data-full libintl \
    && docker-php-ext-configure intl \
    && docker-php-ext-install intl \
    && docker-php-ext-enable intl

RUN apk add --no-cache --virtual .build-deps $PHPIZE_DEPS \
    && apk add --no-cache rabbitmq-c-dev \
    && pecl install amqp \
    && docker-php-ext-enable amqp \
    && pecl clear-cache

RUN apk add --no-cache tzdata supervisor && mkdir /etc/supervisor.d/
COPY ${BUILD_PATH}/infra/docker/php/conf/supervisor.ini /etc/supervisor.d/supervisor.ini
CMD ["/usr/bin/supervisord", "--pidfile=/run/supervisord.pid", "-n", "-c", "/etc/supervisord.conf"]

COPY ${BUILD_PATH}/infra/docker/php/conf/symfony.ini /usr/local/etc/php/conf.d/symfony.ini

## Dev application
FROM builder AS dev
ARG BUILD_PATH=.

RUN apk add --no-cache --virtual .build-deps  $PHPIZE_DEPS  \
    && apk add --no-cache git \
    && pecl install pcov \
    && docker-php-ext-enable pcov \
    && pecl clear-cache \
    && apk del .build-deps \
    && rm -rf /tmp/*

COPY ${BUILD_PATH}/infra/docker/php/scripts/install-symfony.sh /usr/local/bin/
RUN git config --global --add safe.directory /app

COPY --from=composer /usr/bin/composer /usr/bin/composer

## Production
FROM builder AS prod
ENV APP_ENV prod
RUN  sed -i 's/opcache.validate_timestamps.*/opcache.validate_timestamps=0/' /usr/local/etc/php/conf.d/symfony.ini
COPY --chown=www-data . /app
RUN composer install -o -a --no-dev && chown -R www-data .
RUN rm -rf infra/ /usr/bin/composer
USER appuser

## NGINX  CONTAINER
FROM nginx:${NGINX_VERSION} AS nginx
ARG BUILD_PATH=.
COPY ${BUILD_PATH}/infra/docker/nginx/default.conf /etc/nginx/conf.d/default.conf
