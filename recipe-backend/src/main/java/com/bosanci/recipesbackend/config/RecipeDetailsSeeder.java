package com.bosanci.recipesbackend.config;

import com.bosanci.recipesbackend.model.Ingredient;
import com.bosanci.recipesbackend.model.IngredientCategory;
import com.bosanci.recipesbackend.model.PreparationStep;
import com.bosanci.recipesbackend.model.Recipe;
import com.bosanci.recipesbackend.model.RecipeIngredient;
import com.bosanci.recipesbackend.repository.IngredientCategoryRepository;
import com.bosanci.recipesbackend.repository.IngredientRepository;
import com.bosanci.recipesbackend.repository.RecipeRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static java.util.Map.entry;

@Component
@RequiredArgsConstructor
public class RecipeDetailsSeeder {

    private static final Logger log = LoggerFactory.getLogger(RecipeDetailsSeeder.class);

    private record Line(String name, String category, String unit, String quantity) {
    }

    private record Step(String title, String description, String method, Integer minutes) {
    }

    private record Details(List<Line> lines, List<Step> steps) {
    }

    private static Line line(String name, String category, String unit, String quantity) {
        return new Line(name, category, unit, quantity);
    }

    private static Step step(String title, String description, String method, Integer minutes) {
        return new Step(title, description, method, minutes);
    }

    private static final Map<String, Details> DETAILS = Map.ofEntries(
            entry("Palačinke sa džemom", new Details(
                    List.of(
                            line("Brašno", "Žitarice", "g", "250"),
                            line("Mleko", "Mlečni proizvodi", "ml", "500"),
                            line("Jaja", "Mlečni proizvodi", "kom", "2"),
                            line("Ulje", "Začini", "ml", "30"),
                            line("So", "Začini", null, null),
                            line("Džem od kajsija", "Voće", "g", "150")),
                    List.of(
                            step("Priprema smese", "Umutiti jaja, mleko i brašno dok se ne dobije glatka smesa bez grudvica.", null, 5),
                            step("Odmaranje", "Smesu ostaviti da odstoji 15 minuta.", null, 15),
                            step("Pečenje palačinki", "Peći tanke palačinke na zagrejanom tiganju sa po malo ulja, oko minut sa svake strane.", "Pečenje", 20),
                            step("Filovanje", "Premazati palačinke džemom i urolati ili saviti.", null, null)))),

            entry("Domaća pileća supa", new Details(
                    List.of(
                            line("Pileće meso", "Meso", "g", "800"),
                            line("Šargarepa", "Povrće", "kom", "2"),
                            line("Celer", "Povrće", "g", "100"),
                            line("Crni luk", "Povrće", "kom", "1"),
                            line("Brašno", "Žitarice", "g", "200"),
                            line("Jaja", "Mlečni proizvodi", "kom", "1"),
                            line("So", "Začini", null, null)),
                    List.of(
                            step("Kuvanje mesa", "Meso staviti u hladnu vodu sa lukom, šargarepom i celerom i kuvati na tihoj vatri.", "Kuvanje", 60),
                            step("Rezanci", "Umesiti brašno, jaje i prstohvat soli, razvući testo i iseći na rezance.", null, 20),
                            step("Kuvanje rezanaca", "Procediti supu, dodati rezance i kuvati dok ne budu gotovi.", "Kuvanje", 10)))),

            entry("Rižoto sa pečurkama", new Details(
                    List.of(
                            line("Pirinač arborio", "Žitarice", "g", "300"),
                            line("Šampinjoni", "Povrće", "g", "250"),
                            line("Crni luk", "Povrće", "kom", "1"),
                            line("Parmezan", "Mlečni proizvodi", "g", "60"),
                            line("Povrtni bujon", "Začini", "ml", "1000"),
                            line("Maslac", "Mlečni proizvodi", "g", "30")),
                    List.of(
                            step("Dinstanje", "Na maslacu dinstati sitno seckan luk i narezane šampinjone.", "Dinstanje", 10),
                            step("Dodavanje pirinča", "Dodati pirinač i kratko ga prepržiti uz mešanje.", "Prženje", 3),
                            step("Kuvanje", "Postepeno dodavati vrući bujon uz stalno mešanje dok pirinač ne omekša.", "Kuvanje", 20),
                            step("Završetak", "Skloniti sa vatre i umešati parmezan.", null, null)))),

            entry("Posni pasulj", new Details(
                    List.of(
                            line("Pasulj", "Žitarice", "g", "500"),
                            line("Crni luk", "Povrće", "kom", "2"),
                            line("Šargarepa", "Povrće", "kom", "1"),
                            line("Aleva paprika", "Začini", "kašičica", "2"),
                            line("Ulje", "Začini", "ml", "50"),
                            line("Lovorov list", "Začini", "kom", "2"),
                            line("So", "Začini", null, null)),
                    List.of(
                            step("Potapanje", "Pasulj preko noći potopiti u hladnu vodu.", null, null),
                            step("Prvo kuvanje", "Pasulj prekuvati, vodu baciti i naliti svežom.", "Kuvanje", 30),
                            step("Zaprška", "Na ulju dinstati luk i šargarepu, dodati alevu papriku i sipati u pasulj.", "Dinstanje", 10),
                            step("Krčkanje", "Dodati lovorov list i krčkati dok pasulj ne bude potpuno mekan.", "Kuvanje", 60)))),

            entry("Tuna sa grilovanim povrćem", new Details(
                    List.of(
                            line("Svež file tune", "Riba", "g", "400"),
                            line("Tikvice", "Povrće", "kom", "2"),
                            line("Paprika", "Povrće", "kom", "2"),
                            line("Maslinovo ulje", "Začini", "ml", "40"),
                            line("Limun", "Voće", "kom", "1"),
                            line("So", "Začini", null, null),
                            line("Biber", "Začini", null, null)),
                    List.of(
                            step("Priprema povrća", "Tikvice i papriku iseći na deblje kriške i premazati maslinovim uljem.", null, 5),
                            step("Grilovanje povrća", "Povrće grilovati sa obe strane dok ne dobije tragove roštilja.", "Grilovanje", 12),
                            step("Grilovanje tune", "Tunu začiniti i grilovati po par minuta sa svake strane, a zatim je politi limunom.", "Grilovanje", 6)))),

            entry("Veganski burger od leblebija", new Details(
                    List.of(
                            line("Leblebije (kuvane)", "Žitarice", "g", "400"),
                            line("Crni luk", "Povrće", "kom", "1"),
                            line("Ovsene pahuljice", "Žitarice", "g", "60"),
                            line("Avokado", "Voće", "kom", "1"),
                            line("Lepinje za burger", "Žitarice", "kom", "4"),
                            line("Kim", "Začini", null, null)),
                    List.of(
                            step("Priprema mase", "Izgnječiti leblebije, dodati seckan luk, pahuljice i začine i dobro izmešati.", null, 10),
                            step("Oblikovanje", "Od mase oblikovati četiri pljeskavice i ostaviti ih da se stegnu.", null, 15),
                            step("Pečenje", "Pljeskavice peći sa obe strane dok ne dobiju koricu.", "Pečenje", 12),
                            step("Sklapanje", "Burger sklopiti sa kriškama avokada.", null, null)))),

            entry("Pica margarita", new Details(
                    List.of(
                            line("Brašno", "Žitarice", "g", "500"),
                            line("Kvasac", "Žitarice", "g", "7"),
                            line("Paradajz sos", "Povrće", "ml", "200"),
                            line("Mocarela", "Mlečni proizvodi", "g", "200"),
                            line("Bosiljak", "Začini", null, null),
                            line("Maslinovo ulje", "Začini", "ml", "20")),
                    List.of(
                            step("Mesenje testa", "Umesiti testo od brašna, kvasca, vode i soli.", null, 10),
                            step("Dizanje testa", "Testo ostaviti na toplom da udvostruči zapreminu.", null, 60),
                            step("Slaganje", "Razvući testo, premazati sosom i rasporediti mocarelu.", null, 5),
                            step("Pečenje pice", "Peći u rerni zagrejanoj na 250 stepeni.", "Pečenje", 12)))),

            entry("Čokoladna torta", new Details(
                    List.of(
                            line("Čokolada za kuvanje", "Mlečni proizvodi", "g", "200"),
                            line("Brašno", "Žitarice", "g", "200"),
                            line("Šećer", "Začini", "g", "180"),
                            line("Jaja", "Mlečni proizvodi", "kom", "4"),
                            line("Maslac", "Mlečni proizvodi", "g", "150"),
                            line("Orasi", "Orašasti plodovi", "g", "80")),
                    List.of(
                            step("Topljenje čokolade", "Čokoladu i maslac otopiti na pari.", "Kuvanje na pari", 10),
                            step("Mešanje smese", "Umutiti jaja sa šećerom, dodati čokoladnu smesu, brašno i orahe.", null, 10),
                            step("Pečenje korica", "Smesu sipati u kalup i peći na 180 stepeni.", "Pečenje", 35),
                            step("Hlađenje i fil", "Koru ohladiti i premazati čokoladnim filom.", null, 60)))),

            entry("Grčka salata", new Details(
                    List.of(
                            line("Paradajz", "Povrće", "kom", "4"),
                            line("Krastavac", "Povrće", "kom", "2"),
                            line("Crveni luk", "Povrće", "kom", "1"),
                            line("Feta sir", "Mlečni proizvodi", "g", "150"),
                            line("Masline", "Povrće", "g", "80"),
                            line("Maslinovo ulje", "Začini", "ml", "30"),
                            line("Origano", "Začini", null, null)),
                    List.of(
                            step("Sečenje povrća", "Paradajz i krastavac iseći na krupne komade, a luk na kolutove.", null, 8),
                            step("Slaganje", "Povrće izmešati sa maslinama i odozgo staviti fetu.", null, 3),
                            step("Dresing", "Preliti maslinovim uljem i posuti origanom.", null, null)))),

            entry("Sendvič sa piletinom", new Details(
                    List.of(
                            line("Pileći file", "Meso", "g", "150"),
                            line("Hleb za sendvič", "Žitarice", "kom", "2"),
                            line("Zelena salata", "Povrće", "g", "30"),
                            line("Paradajz", "Povrće", "kom", "1"),
                            line("Majonez", "Začini", "kašika", "1")),
                    List.of(
                            step("Pečenje piletine", "Pileći file začiniti i ispeći na tiganju sa obe strane.", "Pečenje", 10),
                            step("Sklapanje", "Hleb premazati majonezom i složiti salatu, paradajz i piletinu.", null, 3))))
    );

    private final RecipeRepository recipeRepository;
    private final IngredientRepository ingredientRepository;
    private final IngredientCategoryRepository categoryRepository;

    @Transactional
    public void assignMissingDetails() {
        Map<String, IngredientCategory> categories = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(IngredientCategory::getName, Function.identity(), (a, b) -> a));
        Map<String, Ingredient> ingredients = new HashMap<>();
        int filled = 0;

        for (Recipe recipe : recipeRepository.findAll()) {
            Details details = DETAILS.get(recipe.getName());
            if (details == null || !recipe.getIngredients().isEmpty() || !recipe.getSteps().isEmpty()) {
                continue;
            }

            int position = 1;
            for (Line line : details.lines()) {
                Ingredient ingredient = ingredients.computeIfAbsent(line.name().toLowerCase(Locale.ROOT),
                        key -> findOrCreate(line, categories));
                recipe.getIngredients().add(RecipeIngredient.builder()
                        .recipe(recipe)
                        .ingredient(ingredient)
                        .quantity(line.quantity() == null ? null : new BigDecimal(line.quantity()))
                        .unit(line.unit())
                        .position(position++)
                        .build());
            }

            int number = 1;
            for (Step step : details.steps()) {
                recipe.getSteps().add(PreparationStep.builder()
                        .recipe(recipe)
                        .stepNumber(number++)
                        .title(step.title())
                        .description(step.description())
                        .preparationMethod(step.method())
                        .durationMinutes(step.minutes())
                        .build());
            }
            filled++;
        }

        if (filled > 0) {
            log.info("Dodati sastojci i koraci pripreme za {} test recepata.", filled);
        }
    }

    private Ingredient findOrCreate(Line line, Map<String, IngredientCategory> categories) {
        return ingredientRepository.findByNameIgnoreCase(line.name())
                .orElseGet(() -> ingredientRepository.save(Ingredient.builder()
                        .name(line.name())
                        .category(categories.get(line.category()))
                        .defaultUnit(line.unit() == null ? "po ukusu" : line.unit())
                        .branded(false)
                        .build()));
    }
}