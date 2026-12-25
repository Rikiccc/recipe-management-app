package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.model.CommentPhoto;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CommentPhotoRepository extends JpaRepository<CommentPhoto, Long> {

    @EntityGraph(attributePaths = {"comment", "comment.author", "comment.recipe"})
    Optional<CommentPhoto> findWithCommentById(Long id);

    @Query("select p.url from CommentPhoto p where p.comment.id in :commentIds")
    List<String> findUrlsByCommentIds(@Param("commentIds") Collection<Long> commentIds);

    @Query("select p.url from CommentPhoto p where p.comment.recipe.id = :recipeId")
    List<String> findUrlsByRecipeId(@Param("recipeId") Long recipeId);

    @Modifying
    @Query("delete from CommentPhoto p where p.comment.id in :commentIds")
    void deleteAllByCommentIds(@Param("commentIds") Collection<Long> commentIds);

    @Modifying
    @Query("delete from CommentPhoto p where p.comment.id in (select c.id from Comment c where c.recipe.id = :recipeId)")
    void deleteAllByRecipeId(@Param("recipeId") Long recipeId);
}
