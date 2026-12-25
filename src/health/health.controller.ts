import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async readiness() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      // Do not expose connection strings, driver errors or infrastructure details.
      throw new ServiceUnavailableException({
        status: 'unavailable',
        database: 'unavailable',
      });
    }

    return {
      status: 'ok',
      database: 'ok',
    };
  }
}
