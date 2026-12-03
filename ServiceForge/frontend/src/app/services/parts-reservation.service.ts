import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Part } from '../models/part.model';
import { PartReservation, PartReservationRequest } from '../models/part-reservation.model';

@Injectable({ providedIn: 'root' })
export class PartsReservationService {

  private readonly baseUrl = environment.apiBaseUrl;

  constructor(private http: HttpClient) {}

  getParts(): Observable<Part[]> {
    return this.http.get<Part[]>(`${this.baseUrl}/parts`);
  }

  reserveParts(
    jobId: number,
    request: PartReservationRequest,
    idempotencyKey: string
  ): Observable<PartReservation> {
    const headers = new HttpHeaders().set('Idempotency-Key', idempotencyKey);
    return this.http.post<PartReservation>(
      `${this.baseUrl}/jobs/${jobId}/reservations`,
      request,
      { headers }
    );
  }
}
