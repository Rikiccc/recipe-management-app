package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.config.AppProperties;
import com.bosanci.recipesbackend.dto.CommentDto;
import com.bosanci.recipesbackend.dto.CommentPhotoDto;
import com.bosanci.recipesbackend.dto.CreateCommentRequest;
import com.bosanci.recipesbackend.dto.UpdateCommentRequest;
import com.bosanci.recipesbackend.exception.BadRequestException;
import com.bosanci.recipesbackend.exception.ForbiddenException;
import com.bosanci.recipesbackend.exception.ResourceNotFoundException;
import com.bosanci.recipesbackend.model.Comment;
import com.bosanci.recipesbackend.model.CommentPhoto;
import com.bosanci.recipesbackend.model.CommentSort;
import com.bosanci.recipesbackend.model.NotificationType;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.Role;
import com.bosanci.recipesbackend.repository.CommentPhotoRepository;
import com.bosanci.recipesbackend.repository.CommentRepository;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.repository.UserRepository;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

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

    private static final int MAX_PHOTOS = 5;

    private final CommentRepository commentRepository;
    private final CommentPhotoRepository photoRepository;
    private final FileStorageService fileStorageService;
    private final AppProperties properties;
    private final RecipeRepository recipeRepository;
    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final NotificationService notificationService;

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
        notifyAboutNewComment(comment);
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
        deleteWithReplies(comment);
    }

    @Transactional
    public void deleteByAdmin(Long commentId) {
        commentRepository.findById(commentId).ifPresent(this::deleteWithReplies);
    }

    @Transactional
    public void deleteAllForRecipe(Long recipeId) {
        List<String> urls = photoRepository.findUrlsByRecipeId(recipeId);
        photoRepository.deleteAllByRecipeId(recipeId);
        commentRepository.deleteAllByRecipeId(recipeId);
        urls.forEach(fileStorageService::delete);
    }

    @Transactional
    public CommentDto addPhoto(Long commentId, MultipartFile file, Long userId) {
        Comment comment = findComment(commentId);
        if (!comment.getAuthor().getId().equals(userId)) {
            throw new ForbiddenException("Fotografije možete dodati samo svom komentaru.");
        }
        if (comment.getPhotos().size() >= MAX_PHOTOS) {
            throw new BadRequestException("Komentar može imati najviše " + MAX_PHOTOS + " fotografija.");
        }
        comment.getPhotos().add(CommentPhoto.builder()
                .comment(comment)
                .url(fileStorageService.saveCommentPhoto(file, commentId))
                .position(comment.getPhotos().size())
                .build());
        return toDto(commentRepository.save(comment), Map.of());
    }

    @Transactional
    public CommentDto deletePhoto(Long commentId, Long photoId, Long userId) {
        Comment comment = findComment(commentId);
        if (!comment.getAuthor().getId().equals(userId)) {
            throw new ForbiddenException("Možete ukloniti samo fotografije svog komentara.");
        }
        CommentPhoto photo = comment.getPhotos().stream()
                .filter(candidate -> candidate.getId().equals(photoId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Fotografija", photoId));
        removePhoto(comment, photo);
        return toDto(commentRepository.save(comment), Map.of());
    }

    @Transactional
    public void deletePhotoByAdmin(Long photoId) {
        photoRepository.findWithCommentById(photoId).ifPresent(photo -> removePhoto(photo.getComment(), photo));
    }

    private void removePhoto(Comment comment, CommentPhoto photo) {
        comment.getPhotos().remove(photo);
        for (int i = 0; i < comment.getPhotos().size(); i++) {
            comment.getPhotos().get(i).setPosition(i);
        }
        fileStorageService.delete(photo.getUrl());
    }

    private void deleteWithReplies(Comment comment) {
        Set<Long> ids = withReplies(comment);
        List<String> urls = photoRepository.findUrlsByCommentIds(ids);
        photoRepository.deleteAllByCommentIds(ids);
        commentRepository.deleteAllByIds(ids);
        urls.forEach(fileStorageService::delete);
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

    /** Obaveštava autora komentara na koji je odgovoreno i autora recepta, ali nikada onoga ko piše. */
    private void notifyAboutNewComment(Comment comment) {
        Recipe recipe = comment.getRecipe();
        Comment parent = comment.getParent();
        Long writerId = comment.getAuthor().getId();
        String writer = comment.getAuthor().getUsername();
        String link = "/recipes/" + recipe.getId() + "#comment-" + comment.getId();

        Long repliedToId = parent != null ? parent.getAuthor().getId() : null;
        if (parent != null && !repliedToId.equals(writerId)) {
            notificationService.notify(
                    parent.getAuthor(),
                    NotificationType.COMMENT_REPLY,
                    "Odgovor na vaš komentar",
                    "Korisnik " + writer + " je odgovorio na vaš komentar na receptu „" + recipe.getName() + "“.",
                    link);
        }

        Long recipeAuthorId = recipe.getAuthor().getId();
        if (!recipeAuthorId.equals(writerId) && !recipeAuthorId.equals(repliedToId)) {
            notificationService.notify(
                    recipe.getAuthor(),
                    NotificationType.NEW_COMMENT,
                    "Novi komentar na vašem receptu",
                    "Korisnik " + writer + " je komentarisao vaš recept „" + recipe.getName() + "“.",
                    link);
        }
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
                comment.getPhotos().stream()
                        .map(photo -> new CommentPhotoDto(photo.getId(), publicUrl(photo.getUrl())))
                        .toList(),
                replies
        );
    }

    private String publicUrl(String path) {
        if (path == null || path.isBlank() || path.startsWith("http://") || path.startsWith("https://")) {
            return path;
        }
        String base = properties.publicBaseUrl();
        return (base.endsWith("/") ? base.substring(0, base.length() - 1) : base) + path;
    }
}