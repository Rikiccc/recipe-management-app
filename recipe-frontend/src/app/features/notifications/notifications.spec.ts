import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { NotificationsModule } from './notifications-module';
import { Notifications } from './notifications';

describe('Notifications', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationsModule],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('should create and load the list', async () => {
    const fixture = TestBed.createComponent(Notifications);
    fixture.detectChanges();

    const http = TestBed.inject(HttpTestingController);
    const list = http.expectOne((request) => request.url.endsWith('/notifications'));
    list.flush({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 });
    await fixture.whenStable();

    expect(fixture.componentInstance).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Još uvek nemate notifikacija');
  });
});
