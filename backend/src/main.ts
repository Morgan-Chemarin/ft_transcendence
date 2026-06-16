import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Needed to activate DTO's validators
  app.useGlobalPipes(new ValidationPipe({ 
    whitelist: true,       // Remove undefined inputs
    forbidNonWhitelisted: true,  // Throw err if unknown input
  }));

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
