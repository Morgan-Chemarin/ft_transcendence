import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { HttpRequestLoggingInterceptor } from './common/interceptors/http-logging-interceptor';
import { requestIdMiddleware } from './common/middleware/request-id.middleware';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(cookieParser()); // Needed to read cookie 
  
  // Middleware generates req.requestId AND header field x-request-id 
  app.use(requestIdMiddleware);

  // Middleware have to 
  // Every request pass through this (to show requestId)
  app.useGlobalInterceptors(new HttpRequestLoggingInterceptor());

  // Needed to activate DTO's validators
  app.useGlobalPipes(new ValidationPipe({ 
    whitelist: true,                      // Remove undefined inputs
    forbidNonWhitelisted: true,           // Throw err if unknown input
  }));

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
