package ro.damaris.menubuilder;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import ro.damaris.menubuilder.models.Category;
import ro.damaris.menubuilder.models.Drink;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.Menu;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;
import ro.damaris.menubuilder.persistence.MenuRepositoryAdapter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testmenuviewdb;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class MenuViewIntegrationTest {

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
    void viewEndpointsRenderTreeApplyStrategyAndHandleNotFound() throws Exception {
        // Save a complete menu tree: Menu -> Category -> Drink -> all 4 leaf types
        Menu menu = new Menu("Meniu de Primăvară");
        Category category = new Category("Signature Tea");
        Drink drink = new Drink("Matcha Tonic");

        FlavorNote flavorNote = new FlavorNote("Note proaspete de matcha japonez și yuzu", "QUOTE");
        DrinkPhotoProxy photoProxy = new DrinkPhotoProxy("https://cdn.menubuilder.ro/matcha-tonic.jpg");
        Price price = new Price(24.50, "RON");
        NutritionAndPrep nutrition = new NutritionAndPrep(85, 3);

        drink.add(flavorNote);
        drink.add(photoProxy);
        drink.add(price);
        drink.add(nutrition);
        category.add(drink);
        menu.add(category);

        Menu savedMenu = menuRepositoryAdapter.save(menu);
        Category savedCategory = (Category) savedMenu.get(0);
        Drink savedDrink = (Drink) savedCategory.get(0);
        FlavorNote savedNote = (FlavorNote) savedDrink.get(0);

        // 1. GET /api/menus
        mockMvc.perform(get("/api/menus"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(savedMenu.getId()))
                .andExpect(jsonPath("$[0].name").value("Meniu de Primăvară"))
                .andExpect(jsonPath("$[0].childrenCount").value(1));

        // 2. GET /api/menus/{id}/view
        MvcResult fullViewResult = mockMvc.perform(get("/api/menus/{id}/view", savedMenu.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tree.id").value(savedMenu.getId()))
                .andExpect(jsonPath("$.tree.type").value("Menu"))
                .andExpect(jsonPath("$.tree.name").value("Meniu de Primăvară"))
                .andExpect(jsonPath("$.tree.children.length()").value(1))
                .andExpect(jsonPath("$.tree.children[0].type").value("Category"))
                .andExpect(jsonPath("$.tree.children[0].name").value("Signature Tea"))
                .andExpect(jsonPath("$.tree.children[0].children[0].type").value("Drink"))
                .andExpect(jsonPath("$.tree.children[0].children[0].name").value("Matcha Tonic"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children.length()").value(4))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[0].type").value("FlavorNote"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[0].details.rawText")
                        .value("Note proaspete de matcha japonez și yuzu"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[0].details.formatType").value("QUOTE"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[0].details.formattedText")
                        .value("« Note proaspete de matcha japonez și yuzu »"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[1].type").value("DrinkPhotoProxy"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[1].details.imageUrl")
                        .value("https://cdn.menubuilder.ro/matcha-tonic.jpg"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[2].type").value("Price"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[2].details.amount").value(24.5))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[2].details.currency").value("RON"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[3].type").value("NutritionAndPrep"))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[3].details.calories").value(85))
                .andExpect(jsonPath("$.tree.children[0].children[0].children[3].details.prepTimeMinutes").value(3))
                .andReturn();

        String renderedText = JsonPath.read(fullViewResult.getResponse().getContentAsString(), "$.renderedText");
        assertThat(renderedText).contains(
                "Menu: Meniu de Primăvară",
                "  Category: Signature Tea",
                "    Drink: Matcha Tonic",
                "      FlavorNote: « Note proaspete de matcha japonez și yuzu »",
                "      DrinkPhoto: https://cdn.menubuilder.ro/matcha-tonic.jpg",
                "      Price: 24.50 RON",
                "      NutritionAndPrep: 85 kcal, 3 min"
        );

        // 3. GET /api/menus/nodes/{nodeId}/view — subtree (Drink)
        MvcResult drinkViewResult = mockMvc.perform(get("/api/menus/nodes/{nodeId}/view", savedDrink.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tree.id").value(savedDrink.getId()))
                .andExpect(jsonPath("$.tree.type").value("Drink"))
                .andExpect(jsonPath("$.tree.name").value("Matcha Tonic"))
                .andExpect(jsonPath("$.tree.children.length()").value(4))
                .andReturn();

        String drinkRenderedText = JsonPath.read(drinkViewResult.getResponse().getContentAsString(), "$.renderedText");
        assertThat(drinkRenderedText).startsWith("Drink: Matcha Tonic");
        assertThat(drinkRenderedText).contains("  FlavorNote: « Note proaspete de matcha japonez și yuzu »");

        // 4. GET /api/menus/nodes/{nodeId}/view — single leaf (FlavorNote)
        mockMvc.perform(get("/api/menus/nodes/{nodeId}/view", savedNote.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tree.id").value(savedNote.getId()))
                .andExpect(jsonPath("$.tree.type").value("FlavorNote"))
                .andExpect(jsonPath("$.tree.details.formattedText").value("« Note proaspete de matcha japonez și yuzu »"))
                .andExpect(jsonPath("$.tree.children").isEmpty());

        // 5. 404 Not Found for nonexistent menu and node
        mockMvc.perform(get("/api/menus/999999/view"))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/menus/nodes/999999/view"))
                .andExpect(status().isNotFound());
    }
}
