package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.dto.CommentDto;
import com.bosanci.recipesbackend.dto.CreateCommentRequest;
import com.bosanci.recipesbackend.dto.UpdateCommentRequest;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ForbiddenException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Comment;
import com.bosanci.recipesbackend.model.CommentSort;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.Role;
import com.bosanci.recipesbackend.repository.CommentRepository;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CommentService {

    private final CommentRepository commentRepository;
    private final RecipeRepository recipeRepository;
    private final UserRepository userRepository;
    private final UserMapper userMapper;

    public List<CommentDto> getForRecipe(Long recipeId, CommentSort sort) {
        if (!recipeRepository.existsById(recipeId)) {
            throw new ResourceNotFoundException("Recept", recipeId);
        }
        List<Comment> comments = commentRepository.findByRecipeIdOrderByCreatedAtAscIdAsc(recipeId);

        Map<Long, List<Comment>> children = new HashMap<>();
        List<Comment> roots = new ArrayList<>();
        for (Comment comment : comments) {
            if (comment.getParent() == null) {
                roots.add(comment);
            } else {
                children.computeIfAbsent(comment.getParent().getId(), id -> new ArrayList<>()).add(comment);
            }
        }
        if (sort == CommentSort.NEWEST) {
            roots.sort(Comparator.comparing(Comment::getCreatedAt).thenComparing(Comment::getId).reversed());
        }
        return roots.stream().map(root -> toDto(root, children)).toList();
    }

    @Transactional
    public CommentDto create(Long recipeId, CreateCommentRequest request, Long userId) {
        Recipe recipe = recipeRepository.findById(recipeId)
                .orElseThrow(() -> new ResourceNotFoundException("Recept", recipeId));
        Comment parent = null;
        if (request.parentId() != null) {
            parent = commentRepository.findById(request.parentId())
                    .orElseThrow(() -> new BadRequestException("Komentar na koji odgovarate više ne postoji."));
            if (!parent.getRecipe().getId().equals(recipeId)) {
                throw new BadRequestException("Komentar na koji odgovarate ne pripada ovom receptu.");
            }
        }
        Comment comment = commentRepository.save(Comment.builder()
                .recipe(recipe)
                .author(userRepository.findById(userId)
                        .orElseThrow(() -> new ResourceNotFoundException("Korisnik", userId)))
                .parent(parent)
                .text(request.text().trim())
                .build());
        return toDto(comment, Map.of());
    }

    @Transactional
    public CommentDto update(Long commentId, UpdateCommentRequest request, Long userId) {
        Comment comment = findComment(commentId);
        if (!comment.getAuthor().getId().equals(userId)) {
            throw new ForbiddenException("Možete menjati samo svoje komentare.");
        }
        comment.setText(request.text().trim());
        comment.setUpdatedAt(LocalDateTime.now());
        return toDto(commentRepository.save(comment), Map.of());
    }

    @Transactional
    public void delete(Long commentId, AuthenticatedUser user) {
        Comment comment = findComment(commentId);
        boolean admin = user.role() == Role.ADMIN;
        if (!admin && !comment.getAuthor().getId().equals(user.id())) {
            throw new ForbiddenException("Možete obrisati samo svoje komentare.");
        }
        commentRepository.deleteAllByIds(withReplies(comment));
    }

    private Set<Long> withReplies(Comment comment) {
        Map<Long, List<Long>> children = new HashMap<>();
        for (Object[] row : commentRepository.findIdsWithParentByRecipeId(comment.getRecipe().getId())) {
            if (row[1] != null) {
                children.computeIfAbsent((Long) row[1], id -> new ArrayList<>()).add((Long) row[0]);
            }
        }
        Set<Long> ids = new LinkedHashSet<>();
        Deque<Long> queue = new ArrayDeque<>();
        queue.add(comment.getId());
        while (!queue.isEmpty()) {
            Long id = queue.poll();
            if (ids.add(id)) {
                queue.addAll(children.getOrDefault(id, List.of()));
            }
        }
        return ids;
    }

    private Comment findComment(Long commentId) {
        return commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Komentar", commentId));
    }

    private CommentDto toDto(Comment comment, Map<Long, List<Comment>> children) {
        List<CommentDto> replies = children.getOrDefault(comment.getId(), List.of()).stream()
                .map(reply -> toDto(reply, children))
                .toList();
        return new CommentDto(
                comment.getId(),
                comment.getParent() != null ? comment.getParent().getId() : null,
                comment.getText(),
                comment.getAuthor().getId(),
                comment.getAuthor().getUsername(),
                userMapper.imageUrl(comment.getAuthor()),
                comment.getCreatedAt(),
                comment.getUpdatedAt() != null,
                replies
        );
    }
}
