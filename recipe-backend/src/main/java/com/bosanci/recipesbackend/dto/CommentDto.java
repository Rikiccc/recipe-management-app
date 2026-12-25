package com.bosanci.recipesbackend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record CommentDto(
        Long id,
        Long parentId,
        String text,
        Long authorId,
        String authorUsername,
        String authorImageUrl,
        LocalDateTime createdAt,
        boolean edited,
        List<CommentPhotoDto> photos,
        List<CommentDto> replies
) {
}
