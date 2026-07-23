import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { HttpRequestLoggingInterceptor } from './common/interceptors/http-logging-interceptor';
import { requestIdMiddleware } from './common/middleware/request-id.middleware';
import { ThrottlerGuard } from '@nestjs/throttler';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalGuards(app.get(ThrottlerGuard));
  
  app.use(cookieParser());
  
  app.use(requestIdMiddleware);

  app.useGlobalInterceptors(new HttpRequestLoggingInterceptor());

  app.useGlobalPipes(new ValidationPipe({ 
    whitelist: true,
    forbidNonWhitelisted: true,
  }));

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
