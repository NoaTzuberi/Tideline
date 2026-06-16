import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Category {
  id: string;
  name: string;
}

export interface Board {
  id: string;
  name?: string;
  image?: string;
  price?: number;
  category: Category | null;
}

@Injectable({
  providedIn: 'root'
})
export class BoardsService {

  private apiUrl = 'http://localhost:5010/products';

  constructor(private http: HttpClient) {}

  getBoards(): Observable<Board[]> {
    return this.http.get<Board[]>(this.apiUrl);
  }
}
