import { Component, OnInit } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { Job } from '../models/job.model';
import { Part } from '../models/part.model';
import {
  PartReservation,
  PartReservationItemRequest,
  PartReservationRequest
} from '../models/part-reservation.model';
import { PartsReservationService } from '../services/parts-reservation.service';
import { TechnicianService } from '../services/technician.service';

@Component({
  selector: 'app-parts-reservation',
  templateUrl: './parts-reservation.component.html',
  styleUrls: ['./parts-reservation.component.css']
})
export class PartsReservationComponent implements OnInit {

  parts: Part[] = [];
  scheduledJobs: Job[] = [];
  selectedJobId: number | null = null;
  requestedQuantities: Record<number, number | null> = {};
  isLoading = false;
  isSubmitting = false;
  errorMessage = '';
  successMessage = '';

  private lastAttempt: { signature: string; key: string } | null = null;

  constructor(
    private partsReservationService: PartsReservationService,
    private technicianService: TechnicianService
  ) {}

  ngOnInit(): void {
    this.loadReservationData();
  }

  reserveParts(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (this.selectedJobId === null) {
      this.errorMessage = 'Select a scheduled job.';
      return;
    }

    const items: PartReservationItemRequest[] = [];
    for (const part of this.parts) {
      const quantity = this.requestedQuantities[part.id];
      if (quantity === null || quantity === undefined || quantity === 0) {
        continue;
      }
      if (!Number.isInteger(quantity) || quantity < 0) {
        this.errorMessage = `Enter a positive whole-number quantity for ${part.name}.`;
        return;
      }
      items.push({ partId: part.id, quantity });
    }

    if (items.length === 0) {
      this.errorMessage = 'Enter a quantity for at least one part.';
      return;
    }

    const request: PartReservationRequest = { items };
    const idempotencyKey = this.getIdempotencyKey(this.selectedJobId, items);
    this.isSubmitting = true;
    this.partsReservationService.reserveParts(
      this.selectedJobId,
      request,
      idempotencyKey
    ).subscribe({
      next: (reservation: PartReservation) => {
        this.successMessage =
          `Reservation #${reservation.id} created for job #${reservation.jobId}.`;
        this.lastAttempt = null;
        this.requestedQuantities = {};
        this.isSubmitting = false;
        this.loadReservationData();
      },
      error: (error) => {
        this.errorMessage = error?.error?.message || 'Could not reserve the requested parts.';
        this.isSubmitting = false;
      }
    });
  }

  private loadReservationData(): void {
    this.isLoading = true;
    this.errorMessage = '';

    forkJoin({
      parts: this.partsReservationService.getParts(),
      technicians: this.technicianService.getTechnicians()
    }).pipe(
      switchMap(({ parts, technicians }) => {
        if (technicians.length === 0) {
          return of({ parts, jobs: [] as Job[] });
        }

        const jobsByTechnician: Observable<Job[]>[] = technicians.map(
          technician => this.technicianService.getJobsForTechnician(technician.id)
        );
        return forkJoin(jobsByTechnician).pipe(
          map(jobGroups => ({
            parts,
            jobs: jobGroups.flat().filter(job => job.status === 'SCHEDULED')
          }))
        );
      })
    ).subscribe({
      next: ({ parts, jobs }) => {
        this.parts = parts;
        this.scheduledJobs = jobs.sort((a, b) => a.startTime.localeCompare(b.startTime));
        this.requestedQuantities = {};
        this.parts.forEach(part => this.requestedQuantities[part.id] = 0);
        this.isLoading = false;
      },
      error: () => {
        this.errorMessage = 'Could not load the parts catalog and scheduled jobs.';
        this.isLoading = false;
      }
    });
  }

  private getIdempotencyKey(jobId: number, items: PartReservationItemRequest[]): string {
    const signature = JSON.stringify({
      jobId,
      items: [...items].sort((a, b) => a.partId - b.partId)
    });
    if (this.lastAttempt?.signature !== signature) {
      this.lastAttempt = { signature, key: this.createIdempotencyKey() };
    }
    return this.lastAttempt.key;
  }

  private createIdempotencyKey(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
