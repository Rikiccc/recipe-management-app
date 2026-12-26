package com.bosanci.recipesbackend.controller;

import com.bosanci.recipesbackend.dto.CommentDto;
import com.bosanci.recipesbackend.dto.CreateCommentRequest;
import com.bosanci.recipesbackend.dto.UpdateCommentRequest;
import com.bosanci.recipesbackend.model.CommentSort;
import com.bosanci.recipesbackend.security.AuthenticatedUser;
import com.bosanci.recipesbackend.service.CommentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CommentController {

    private final CommentService commentService;

    @GetMapping("/recipes/{recipeId}/comments")
    public List<CommentDto> getForRecipe(@PathVariable Long recipeId,
                                         @RequestParam(defaultValue = "NEWEST") CommentSort sort) {
        return commentService.getForRecipe(recipeId, sort);
    }

    @PostMapping("/recipes/{recipeId}/comments")
    public ResponseEntity<CommentDto> create(@PathVariable Long recipeId,
                                             @Valid @RequestBody CreateCommentRequest request,
                                             @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(commentService.create(recipeId, request, user.id()));
    }

    @PutMapping("/comments/{id}")
    public CommentDto update(@PathVariable Long id, @Valid @RequestBody UpdateCommentRequest request,
                             @AuthenticationPrincipal AuthenticatedUser user) {
        return commentService.update(id, request, user.id());
    }

    @DeleteMapping("/comments/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser user) {
        commentService.delete(id, user);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/comments/{id}/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CommentDto addPhoto(@PathVariable Long id, @RequestParam("file") MultipartFile file,
                               @AuthenticationPrincipal AuthenticatedUser user) {
        return commentService.addPhoto(id, file, user.id());
    }

    @DeleteMapping("/comments/{id}/photos/{photoId}")
    public CommentDto deletePhoto(@PathVariable Long id, @PathVariable Long photoId,
                                  @AuthenticationPrincipal AuthenticatedUser user) {
        return commentService.deletePhoto(id, photoId, user.id());
    }
}
