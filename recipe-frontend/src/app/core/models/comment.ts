export type CommentSort = 'NEWEST' | 'OLDEST';

export interface CommentPhoto {
  id: number;
  url: string;
}

export interface RecipeComment {
  id: number;
  parentId: number | null;
  text: string;
  authorId: number;
  authorUsername: string;
  authorImageUrl: string | null;
  createdAt: string;
  edited: boolean;
  photos: CommentPhoto[];
  replies: RecipeComment[];
}
