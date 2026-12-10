import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import { PrismaExceptionFilter } from './prisma/prisma-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.enableCors();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new PrismaExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('POS & E-commerce API')
    .setDescription(
      [
        'Hybrid Point of Sale (POS), Synchronized Centralized Inventory, E-commerce Storefront, and Outsourced Order Logistics RESTful API.',
        '',
        '**Pre-seeded Demo Accounts (Password for all: `Password123!`):**',
        '- **ADMIN:** `admin@shop.com`',
        '- **CASHIER:** `cashier@shop.com`',
        '- **CUSTOMER:** `customer@shop.com` / `lucas@customer.com`',
      ].join('\n'),
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
