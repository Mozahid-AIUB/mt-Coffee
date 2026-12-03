
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { ValidationPipe, UnprocessableEntityException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error('FRONTEND_URL is missing from the .env file.');
  }

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // A native app sends no Origin header at all, so `!origin` is what
      // lets the phone through. The LAN pattern is for a browser opened on
      // another device during development.
      const isLocalNetwork =
        /^http:\/\/localhost:\d+$/.test(origin ?? '') ||
        /^http:\/\/(?:127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+):\d+$/.test(
          origin ?? '',
        );

      if (!origin || origin === frontendUrl || isLocalNetwork) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Client'],
  });

  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));

  app.use(cookieParser());

  app.setGlobalPrefix('api');

 
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    errorHttpStatusCode: 422,
    exceptionFactory: (errors) => {
      const formattedErrors: Record<string, string> = {};

      for (const error of errors) {
        const constraints = error.constraints;

        if (constraints) {
          formattedErrors[error.property] =
            constraints.isNotEmpty ?? Object.values(constraints)[0];
        }
      }

      return new UnprocessableEntityException({
        success: false,
        message: 'Validation failed.',
        errors: formattedErrors,
      });
    },
  }),
);

const config = new DocumentBuilder()
  .setTitle('Manush Tech Lunch & Snacks Management API')
  .setDescription(
    'API documentation for the Manush Tech Lunch & Snacks Management System.',
  )
  .setVersion('1.0')
  .addBearerAuth()
  .build();

const document = SwaggerModule.createDocument(app, config);

SwaggerModule.setup('docs', app, document, {
  useGlobalPrefix: true,
});
  await app.listen(process.env.PORT ?? 4000);

  console.log(`Backend is running at: http://localhost:4000/api`);
}

bootstrap();
