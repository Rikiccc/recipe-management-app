package com.bosanci.recipesbackend.repository;

import com.bosanci.recipesbackend.model.Comment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {

    @EntityGraph(attributePaths = {"author", "parent", "photos"})
    List<Comment> findByRecipeIdOrderByCreatedAtAscIdAsc(Long recipeId);

    @Query("select c.id, c.parent.id from Comment c where c.recipe.id = :recipeId")
    List<Object[]> findIdsWithParentByRecipeId(@Param("recipeId") Long recipeId);

    @Modifying
    @Query("delete from Comment c where c.id in :ids")
    void deleteAllByIds(@Param("ids") Collection<Long> ids);

    @Modifying
    @Query("delete from Comment c where c.recipe.id = :recipeId")
    void deleteAllByRecipeId(@Param("recipeId") Long recipeId);
}
