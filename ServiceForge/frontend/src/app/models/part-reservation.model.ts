export interface PartReservationItemRequest {
  partId: number;
  quantity: number;
}

export interface PartReservationRequest {
  items: PartReservationItemRequest[];
}

export interface PartReservationLine {
  partId: number;
  quantity: number;
}

export interface PartReservation {
  id: number;
  jobId: number;
  items: PartReservationLine[];
}
