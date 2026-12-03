import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  app.useLogger(app.get(Logger));

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT') ?? 3000;
  const frontendUrl = configService.get<string>('FRONTEND_URL') ?? 'http://localhost:5173';

  // Security headers & request body limits
  app.use(helmet());
  app.use(json({ limit: '100kb' }));
  app.use(urlencoded({ extended: true, limit: '100kb' }));

  app.enableCors({
    origin: frontendUrl.split(',').map((origin) => origin.trim()),
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Session-Id'],
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  // OpenAPI / Swagger documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Conversational Data Analyst API')
    .setDescription(
      'Secure AI-powered natural-language business intelligence API for banking onboarding and transaction datasets.',
    )
    .setVersion('1.0.0')
    .addTag('Analytics')
    .addTag('Conversations')
    .addTag('Health')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port);
  app
    .get(Logger)
    .log(
      `Conversational Data Analyst API listening on http://localhost:${port}/api/v1 (Swagger: /api/docs)`,
    );
}

bootstrap();
