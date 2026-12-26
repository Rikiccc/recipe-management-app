package com.bosanci.recipesbackend.service;

import com.bosanci.recipesbackend.config.AppProperties;
import com.bosanci.recipesbackend.exception.BadRequestException;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
public class FileStorageService {

    public static final String URL_PREFIX = "/uploads/";

    private static final String PROFILE_DIR = "profiles/";
    private static final String RECIPE_DIR = "recipes/";
    private static final String RECIPE_UPLOAD_PREFIX = "recipe-";
    private static final String STEP_DIR = "steps/";
    private static final String COMMENT_DIR = "comments/";

    private final Path root;

    public FileStorageService(AppProperties properties) {
        this.root = Paths.get(properties.upload().dir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root.resolve(PROFILE_DIR));
            Files.createDirectories(root.resolve(RECIPE_DIR));
            Files.createDirectories(root.resolve(STEP_DIR));
            Files.createDirectories(root.resolve(COMMENT_DIR));
        } catch (IOException e) {
            throw new UncheckedIOException("Ne mogu da napravim folder za upload: " + root, e);
        }
    }

    public Path root() {
        return root;
    }

    public String saveProfileImage(MultipartFile file, Long userId) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Izaberite sliku.");
        }
        String extension = detectImageExtension(file);
        String relative = PROFILE_DIR + "user-" + userId + "-" + UUID.randomUUID() + "." + extension;
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, root.resolve(relative));
        } catch (IOException e) {
            throw new UncheckedIOException("Čuvanje slike nije uspelo.", e);
        }
        return URL_PREFIX + relative;
    }

    public String saveRecipeImage(MultipartFile file, Long recipeId) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Izaberite sliku.");
        }
        String extension = detectImageExtension(file);
        String relative = RECIPE_DIR + RECIPE_UPLOAD_PREFIX + recipeId + "-" + UUID.randomUUID() + "." + extension;
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, root.resolve(relative));
        } catch (IOException e) {
            throw new UncheckedIOException("Čuvanje slike nije uspelo.", e);
        }
        return URL_PREFIX + relative;
    }

    public String saveStepPhoto(MultipartFile file, Long recipeId) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Izaberite sliku.");
        }
        String extension = detectImageExtension(file);
        String relative = STEP_DIR + "step-" + recipeId + "-" + UUID.randomUUID() + "." + extension;
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, root.resolve(relative));
        } catch (IOException e) {
            throw new UncheckedIOException("Čuvanje slike nije uspelo.", e);
        }
        return URL_PREFIX + relative;
    }

    public String saveCommentPhoto(MultipartFile file, Long commentId) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Izaberite sliku.");
        }
        String extension = detectImageExtension(file);
        String relative = COMMENT_DIR + "comment-" + commentId + "-" + UUID.randomUUID() + "." + extension;
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, root.resolve(relative));
        } catch (IOException e) {
            throw new UncheckedIOException("Čuvanje slike nije uspelo.", e);
        }
        return URL_PREFIX + relative;
    }

    public boolean isUploadedStepPhoto(String urlPath) {
        return urlPath != null && urlPath.startsWith(URL_PREFIX + STEP_DIR);
    }

    public boolean isUploadedRecipeImage(String urlPath) {
        return urlPath != null && urlPath.startsWith(URL_PREFIX + RECIPE_DIR + RECIPE_UPLOAD_PREFIX);
    }

    public void delete(String urlPath) {
        if (urlPath == null || !urlPath.startsWith(URL_PREFIX)) {
            return;
        }
        Path target = root.resolve(urlPath.substring(URL_PREFIX.length())).normalize();
        if (!target.startsWith(root)) {
            return;
        }
        try {
            Files.deleteIfExists(target);
        } catch (IOException e) {
            return;
        }
    }

    private String detectImageExtension(MultipartFile file) {
        byte[] head = new byte[12];
        int read;
        try (InputStream in = file.getInputStream()) {
            read = in.readNBytes(head, 0, head.length);
        } catch (IOException e) {
            throw new BadRequestException("Fajl nije moguće pročitati.");
        }
        if (read >= 3 && (head[0] & 0xFF) == 0xFF && (head[1] & 0xFF) == 0xD8 && (head[2] & 0xFF) == 0xFF) {
            return "jpg";
        }
        if (read >= 8 && (head[0] & 0xFF) == 0x89 && head[1] == 'P' && head[2] == 'N' && head[3] == 'G') {
            return "png";
        }
        if (read >= 12 && head[0] == 'R' && head[1] == 'I' && head[2] == 'F' && head[3] == 'F'
                && head[8] == 'W' && head[9] == 'E' && head[10] == 'B' && head[11] == 'P') {
            return "webp";
        }
        if (read >= 4 && head[0] == 'G' && head[1] == 'I' && head[2] == 'F' && head[3] == '8') {
            return "gif";
        }
        throw new BadRequestException("Dozvoljene su samo slike (JPG, PNG, WEBP ili GIF).");
    }
}