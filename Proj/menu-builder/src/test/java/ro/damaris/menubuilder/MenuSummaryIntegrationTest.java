package ro.damaris.menubuilder;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import ro.damaris.menubuilder.dto.MenuSummaryResponse;
import ro.damaris.menubuilder.models.Category;
import ro.damaris.menubuilder.models.Drink;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.Menu;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;
import ro.damaris.menubuilder.persistence.MenuRepositoryAdapter;
import ro.damaris.menubuilder.visitors.MenuSummaryVisitor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testmenusummarydb;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class MenuSummaryIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private MenuRepositoryAdapter menuRepositoryAdapter;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }

    @Test
    void summarizeMenuAndSubtreeComputesAccurateStatistics() throws Exception {
        Menu menu = new Menu("Meniu Complet");

        Category espressoBar = new Category("Espresso Bar");

        Drink flatWhite = new Drink("Flat White");
        flatWhite.add(new FlavorNote("Note de alune și ciocolată", "QUOTE"));
        flatWhite.add(new DrinkPhotoProxy("https://cdn.menubuilder.ro/flat-white.jpg"));
        flatWhite.add(new Price(18.50, "RON"));
        flatWhite.add(new NutritionAndPrep(110, 3));

        Drink caramelLatte = new Drink("Caramel Latte");
        caramelLatte.add(new FlavorNote("caramel sărat", "UPPERCASE"));
        caramelLatte.add(new DrinkPhotoProxy("https://cdn.menubuilder.ro/caramel-latte.jpg"));
        caramelLatte.add(new Price(22.00, "RON"));
        caramelLatte.add(new NutritionAndPrep(245, 5));

        espressoBar.add(flatWhite);
        espressoBar.add(caramelLatte);

        Category signatureCocktails = new Category("Signature Cocktails");

        Drink winterNegroni = new Drink("Winter Negroni");
        winterNegroni.add(new FlavorNote("Portocală caramelizată și bitter", "NONE"));
        winterNegroni.add(new DrinkPhotoProxy("https://cdn.menubuilder.ro/winter-negroni.jpg"));
        winterNegroni.add(new Price(37.00, "RON"));
        winterNegroni.add(new NutritionAndPrep(190, 6));

        signatureCocktails.add(winterNegroni);

        menu.add(espressoBar);
        menu.add(signatureCocktails);

        Menu savedMenu = menuRepositoryAdapter.save(menu);
        Category savedEspressoBar = (Category) savedMenu.get(0);

        // a) GET /api/menus/{id}/summary — full menu
        mockMvc.perform(get("/api/menus/{id}/summary", savedMenu.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rootId").value(savedMenu.getId()))
                .andExpect(jsonPath("$.rootType").value("Menu"))
                .andExpect(jsonPath("$.rootName").value("Meniu Complet"))
                .andExpect(jsonPath("$.totalNodes").value(18))
                .andExpect(jsonPath("$.totalCategories").value(2))
                .andExpect(jsonPath("$.totalDrinks").value(3))
                .andExpect(jsonPath("$.totalFlavorNotes").value(3))
                .andExpect(jsonPath("$.totalPhotos").value(3))
                .andExpect(jsonPath("$.totalPrice").value(77.5))
                .andExpect(jsonPath("$.averagePrice").value(25.83))
                .andExpect(jsonPath("$.minPrice").value(18.5))
                .andExpect(jsonPath("$.maxPrice").value(37.0))
                .andExpect(jsonPath("$.totalCalories").value(545))
                .andExpect(jsonPath("$.averageCalories").value(181.67))
                .andExpect(jsonPath("$.totalPrepTimeMinutes").value(14))
                .andExpect(jsonPath("$.averagePrepTimeMinutes").value(4.67));

        // b) GET /api/menus/nodes/{categoryId}/summary — single category subtree
        mockMvc.perform(get("/api/menus/nodes/{nodeId}/summary", savedEspressoBar.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rootId").value(savedEspressoBar.getId()))
                .andExpect(jsonPath("$.rootType").value("Category"))
                .andExpect(jsonPath("$.rootName").value("Espresso Bar"))
                .andExpect(jsonPath("$.totalNodes").value(11))
                .andExpect(jsonPath("$.totalCategories").value(1))
                .andExpect(jsonPath("$.totalDrinks").value(2))
                .andExpect(jsonPath("$.totalFlavorNotes").value(2))
                .andExpect(jsonPath("$.totalPhotos").value(2))
                .andExpect(jsonPath("$.totalPrice").value(40.5))
                .andExpect(jsonPath("$.averagePrice").value(20.25))
                .andExpect(jsonPath("$.minPrice").value(18.5))
                .andExpect(jsonPath("$.maxPrice").value(22.0))
                .andExpect(jsonPath("$.totalCalories").value(355))
                .andExpect(jsonPath("$.averageCalories").value(177.5))
                .andExpect(jsonPath("$.totalPrepTimeMinutes").value(8))
                .andExpect(jsonPath("$.averagePrepTimeMinutes").value(4.0));
    }

    @Test
    void summarizeEmptyMenuReturnsZerosWithoutNaNOrInfinity() throws Exception {
        Menu savedEmptyMenu = menuRepositoryAdapter.save(new Menu("Meniu Gol"));

        mockMvc.perform(get("/api/menus/{id}/summary", savedEmptyMenu.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rootId").value(savedEmptyMenu.getId()))
                .andExpect(jsonPath("$.rootType").value("Menu"))
                .andExpect(jsonPath("$.rootName").value("Meniu Gol"))
                .andExpect(jsonPath("$.totalNodes").value(1))
                .andExpect(jsonPath("$.totalCategories").value(0))
                .andExpect(jsonPath("$.totalDrinks").value(0))
                .andExpect(jsonPath("$.totalFlavorNotes").value(0))
                .andExpect(jsonPath("$.totalPhotos").value(0))
                .andExpect(jsonPath("$.totalPrice").value(0.0))
                .andExpect(jsonPath("$.averagePrice").value(0.0))
                .andExpect(jsonPath("$.minPrice").value(0.0))
                .andExpect(jsonPath("$.maxPrice").value(0.0))
                .andExpect(jsonPath("$.totalCalories").value(0))
                .andExpect(jsonPath("$.averageCalories").value(0.0))
                .andExpect(jsonPath("$.totalPrepTimeMinutes").value(0))
                .andExpect(jsonPath("$.averagePrepTimeMinutes").value(0.0));
    }

    @Test
    void summarizeNonExistentIdReturnsNotFound() throws Exception {
        mockMvc.perform(get("/api/menus/999999/summary"))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/menus/nodes/999999/summary"))
                .andExpect(status().isNotFound());
    }

    @Test
    void summaryVisitorDoesNotTriggerVirtualProxyPhotoLoading() {
        Menu menu = new Menu("Proxy Check Menu");
        Drink drink = new Drink("Espresso");
        DrinkPhotoProxy proxy = new DrinkPhotoProxy("https://cdn.menubuilder.ro/espresso-heavy.jpg");
        drink.add(proxy);
        menu.add(drink);

        MenuSummaryVisitor visitor = new MenuSummaryVisitor();
        menu.accept(visitor);
        MenuSummaryResponse summary = visitor.toResponse();

        assertThat(summary.getTotalPhotos()).isEqualTo(1);
        assertThat(summary.getTotalNodes()).isEqualTo(3);
        assertThat(proxy.getRealPhoto()).isNull();
    }
}
