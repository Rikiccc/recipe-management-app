package com.bosanci.recipesbackend.config;

import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import com.bosanci.recipesbackend.service.FileStorageService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static java.util.Map.entry;

/**
 * Adds main photos to test recipes that don't have one, or whose photo file is missing.
 * 
 * On startup, photos are copied from src/main/resources/seed/recipes/
 * to uploads/recipes/. This also works for existing test recipes.
 * If a photo is missing, the recipe card shows a placeholder icon.
 */
@Component
@RequiredArgsConstructor
public class RecipeImageSeeder {

    private static final Logger log = LoggerFactory.getLogger(RecipeImageSeeder.class);

    private static final String SEED_DIR = "seed/recipes/";
    private static final String UPLOAD_SUBDIR = "recipes/";
    private static final List<String> EXTENSIONS = List.of("jpg", "jpeg", "png", "webp");

    /** Naziv test recepta -> naziv fajla slike (bez ekstenzije). */
    private static final Map<String, String> IMAGE_FILES = Map.ofEntries(
            entry("Palačinke sa džemom", "palacinke"),
            entry("Domaća pileća supa", "pileca-supa"),
            entry("Rižoto sa pečurkama", "rizoto"),
            entry("Posni pasulj", "pasulj"),
            entry("Tuna sa grilovanim povrćem", "tuna"),
            entry("Veganski burger od leblebija", "veganski-burger"),
            entry("Pica margarita", "pica"),
            entry("Čokoladna torta", "cokoladna-torta"),
            entry("Grčka salata", "grcka-salata"),
            entry("Sendvič sa piletinom", "sendvic")
    );

    private final RecipeRepository recipeRepository;
    private final FileStorageService fileStorage;

    @Transactional
    public void assignMissingImages() {
        int assigned = 0;
        for (Recipe recipe : recipeRepository.findAll()) {
            String baseName = IMAGE_FILES.get(recipe.getName());
            if (baseName == null || hasUsableImage(recipe.getMainImageUrl(), baseName)) {
                continue;
            }
            String url = copySeedImage(baseName);
            if (url != null) {
                recipe.setMainImageUrl(url);
                assigned++;
            }
        }
        if (assigned > 0) {
            log.info("Dodeljene slike za {} test recepata.", assigned);
        }
    }

    private boolean hasUsableImage(String url, String baseName) {
        if (url == null || url.isBlank()) {
            return false;
        }
        boolean seedImage = url.startsWith(FileStorageService.URL_PREFIX + UPLOAD_SUBDIR + baseName + ".");
        if (!seedImage) {
            return true;
        }
        Path file = fileStorage.root().resolve(url.substring(FileStorageService.URL_PREFIX.length())).normalize();
        return Files.exists(file);
    }

    /** Copies an image from resources to the upload folder and returns its URL path. */
    private String copySeedImage(String baseName) {
        for (String extension : EXTENSIONS) {
            ClassPathResource resource = new ClassPathResource(SEED_DIR + baseName + "." + extension);
            if (!resource.exists()) {
                continue;
            }
            String fileName = baseName + "." + extension;
            Path directory = fileStorage.root().resolve(UPLOAD_SUBDIR);
            Path target = directory.resolve(fileName);
            try {
                Files.createDirectories(directory);
                if (!Files.exists(target)) {
                    try (InputStream in = resource.getInputStream()) {
                        Files.copy(in, target);
                    }
                }
            } catch (IOException e) {
                log.warn("Slika {} nije kopirana: {}", fileName, e.getMessage());
                return null;
            }
            return FileStorageService.URL_PREFIX + UPLOAD_SUBDIR + fileName;
        }
        return null;
    }
}
