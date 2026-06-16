import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BoardsService, Board } from '../core/services/boards.service';

@Component({
  selector: 'app-boards',
  templateUrl: './boards.component.html',
  styleUrl: './boards.component.css',
  standalone: true,
  imports: [CommonModule]
})
export class BoardsComponent implements OnInit {

  boards: Board[] = [];
  filteredBoards: Board[] = [];

  selectedCategory: string = 'All';

  categories: string[] = ['All', 'Longboard', 'Fish', 'Shortboard'];

  constructor(private boardsService: BoardsService) {}

  ngOnInit(): void {
    this.boardsService.getBoards().subscribe((data) => {
      this.boards = data;
      this.filteredBoards = data;
    });
  }

  filterCategory(category: string) {
    this.selectedCategory = category;

    if (category === 'All') {
      this.filteredBoards = this.boards;
    } else {
      this.filteredBoards = this.boards.filter(
        b => b.category?.name === category
      );
    }
  }
}
