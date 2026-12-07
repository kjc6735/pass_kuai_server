import request from 'supertest';
import { closeTestApp, createTestApp, TestApp } from './helpers';

describe('앱 최소 버전 (e2e)', () => {
  let t: TestApp;

  afterEach(() => closeTestApp(t));

  it('정하지 않으면 0.0.0을 토큰 없이 돌려준다', async () => {
    t = await createTestApp({
      APP_MIN_VERSION_IOS: '',
      APP_MIN_VERSION_ANDROID: '',
      APP_STORE_URL_IOS: '',
      APP_STORE_URL_ANDROID: '',
    });
    await request(t.app.getHttpServer())
      .get('/app/version')
      .expect(200, {
        ios: { minVersion: '0.0.0', storeUrl: null },
        android: {
          minVersion: '0.0.0',
          storeUrl:
            'https://play.google.com/store/apps/details?id=com.passkuai.app',
        },
      });
  });

  it('환경 변수로 플랫폼마다 최소 버전과 스토어 주소를 정한다', async () => {
    t = await createTestApp({
      APP_MIN_VERSION_IOS: '1.0.1',
      APP_MIN_VERSION_ANDROID: '1.2.0',
      APP_STORE_URL_IOS: 'https://apps.apple.com/app/id1234567890',
    });
    await request(t.app.getHttpServer())
      .get('/app/version')
      .expect(200, {
        ios: {
          minVersion: '1.0.1',
          storeUrl: 'https://apps.apple.com/app/id1234567890',
        },
        android: {
          minVersion: '1.2.0',
          storeUrl:
            'https://play.google.com/store/apps/details?id=com.passkuai.app',
        },
      });
  });
});
