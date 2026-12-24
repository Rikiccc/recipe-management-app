export type CommentSort = 'NEWEST' | 'OLDEST';

export interface RecipeComment {
  id: number;
  parentId: number | null;
  text: string;
  authorId: number;
  authorUsername: string;
  authorImageUrl: string | null;
  createdAt: string;
  edited: boolean;
  replies: RecipeComment[];
}
