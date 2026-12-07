import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../common/public.decorator';
import type { EnvConfig } from '../config/env.schema';
import { Env } from '../constants/env';

@Public()
@SkipThrottle()
@Controller('app')
export class AppVersionController {
  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  @Get('version')
  version() {
    return {
      ios: {
        minVersion: this.config.get(Env.APP_MIN_VERSION_IOS, { infer: true }),
        storeUrl:
          this.config.get(Env.APP_STORE_URL_IOS, { infer: true }) || null,
      },
      android: {
        minVersion: this.config.get(Env.APP_MIN_VERSION_ANDROID, {
          infer: true,
        }),
        storeUrl: this.config.get(Env.APP_STORE_URL_ANDROID, { infer: true }),
      },
    };
  }
}
