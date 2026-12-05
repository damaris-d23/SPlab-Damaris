package ro.damaris.menubuilder;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import ro.damaris.menubuilder.models.BaseElement;
import ro.damaris.menubuilder.models.Category;
import ro.damaris.menubuilder.models.Drink;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.Menu;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;
import ro.damaris.menubuilder.observer.MenuSubject;
import ro.damaris.menubuilder.observer.Observer;
import ro.damaris.menubuilder.persistence.MenuRepositoryAdapter;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:testmenudb;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class MenuAddIntegrationTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private MenuRepositoryAdapter menuRepositoryAdapter;

    @Autowired
    private MenuSubject menuSubject;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }

    @Test
    void fullPostChainPersistsInH2AndNotifiesObservers() throws Exception {
        List<Object> receivedEvents = new ArrayList<>();
        Observer testObserver = receivedEvents::add;
        menuSubject.attach(testObserver);

        try {
            // 1. POST /api/menus
            MvcResult menuResult = mockMvc.perform(post("/api/menus")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"name": "Meniu de Iarnă"}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.id").isNumber())
                    .andExpect(jsonPath("$.type").value("Menu"))
                    .andExpect(jsonPath("$.name").value("Meniu de Iarnă"))
                    .andReturn();
            Long menuId = ((Number) JsonPath.read(menuResult.getResponse().getContentAsString(), "$.id")).longValue();

            // 2. POST /api/menus/nodes/{parentId}/categories
            MvcResult categoryResult = mockMvc.perform(post("/api/menus/nodes/{parentId}/categories", menuId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"name": "Espresso Bar"}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.type").value("Category"))
                    .andExpect(jsonPath("$.parentId").value(menuId))
                    .andExpect(jsonPath("$.name").value("Espresso Bar"))
                    .andReturn();
            Long categoryId = ((Number) JsonPath.read(categoryResult.getResponse().getContentAsString(), "$.id")).longValue();

            // 3. POST /api/menus/nodes/{parentId}/drinks
            MvcResult drinkResult = mockMvc.perform(post("/api/menus/nodes/{parentId}/drinks", categoryId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"name": "Gingerbread Latte"}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.type").value("Drink"))
                    .andExpect(jsonPath("$.parentId").value(categoryId))
                    .andExpect(jsonPath("$.name").value("Gingerbread Latte"))
                    .andReturn();
            Long drinkId = ((Number) JsonPath.read(drinkResult.getResponse().getContentAsString(), "$.id")).longValue();

            // 4. POST /api/menus/nodes/{drinkId}/flavor-notes (QUOTE & UPPERCASE)
            mockMvc.perform(post("/api/menus/nodes/{drinkId}/flavor-notes", drinkId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"text": "Note de scorțișoară", "formatType": "QUOTE"}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.type").value("FlavorNote"))
                    .andExpect(jsonPath("$.formatType").value("QUOTE"))
                    .andExpect(jsonPath("$.formattedText").value("« Note de scorțișoară »"));

            mockMvc.perform(post("/api/menus/nodes/{drinkId}/flavor-notes", drinkId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"text": "espresso dublu", "formatType": "UPPERCASE"}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.formatType").value("UPPERCASE"))
                    .andExpect(jsonPath("$.formattedText").value("ESPRESSO DUBLU"));

            // 5. POST /api/menus/nodes/{drinkId}/photos
            mockMvc.perform(post("/api/menus/nodes/{drinkId}/photos", drinkId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"imageUrl": "https://cdn.menubuilder.ro/latte.jpg"}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.type").value("DrinkPhotoProxy"))
                    .andExpect(jsonPath("$.imageUrl").value("https://cdn.menubuilder.ro/latte.jpg"));

            // 6. POST /api/menus/nodes/{drinkId}/prices
            MvcResult priceResult = mockMvc.perform(post("/api/menus/nodes/{drinkId}/prices", drinkId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"amount": 18.5, "currency": "RON"}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.type").value("Price"))
                    .andExpect(jsonPath("$.amount").value(18.5))
                    .andExpect(jsonPath("$.currency").value("RON"))
                    .andReturn();
            Long priceId = ((Number) JsonPath.read(priceResult.getResponse().getContentAsString(), "$.id")).longValue();

            // 7. POST /api/menus/nodes/{drinkId}/nutrition
            mockMvc.perform(post("/api/menus/nodes/{drinkId}/nutrition", drinkId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"calories": 120, "prepTimeMinutes": 4}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.type").value("NutritionAndPrep"))
                    .andExpect(jsonPath("$.calories").value(120))
                    .andExpect(jsonPath("$.prepTimeMinutes").value(4));

            // 8. Error handling: 404 Not Found for missing parent
            mockMvc.perform(post("/api/menus/nodes/999999/categories")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"name": "Invalid"}
                                    """))
                    .andExpect(status().isNotFound());

            // 9. Error handling: 400 Bad Request when parent is a leaf (not MenuSection)
            mockMvc.perform(post("/api/menus/nodes/{parentId}/drinks", priceId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"name": "Cannot nest under Price"}
                                    """))
                    .andExpect(status().isBadRequest());

            // 10. Reload full tree from H2 and verify persistence + Strategy reconstruction + Proxy laziness
            Menu loadedMenu = menuRepositoryAdapter.findById(menuId).orElseThrow();
            assertThat(loadedMenu.getName()).isEqualTo("Meniu de Iarnă");
            assertThat(loadedMenu.getChildren()).hasSize(1);

            Category loadedCategory = (Category) loadedMenu.get(0);
            assertThat(loadedCategory.getName()).isEqualTo("Espresso Bar");
            assertThat(loadedCategory.getChildren()).hasSize(1);

            Drink loadedDrink = (Drink) loadedCategory.get(0);
            assertThat(loadedDrink.getName()).isEqualTo("Gingerbread Latte");
            assertThat(loadedDrink.getChildren()).hasSize(5);

            List<BaseElement> leaves = loadedDrink.getChildren();
            FlavorNote quoteNote = (FlavorNote) leaves.stream()
                    .filter(e -> e instanceof FlavorNote fn && "QUOTE".equals(fn.getFormatType()))
                    .findFirst().orElseThrow();
            assertThat(quoteNote.getFormatStrategy()).isNull(); // @Transient — not stored in DB
            assertThat(quoteNote.getFormattedText()).isEqualTo("« Note de scorțișoară »");

            FlavorNote upperNote = (FlavorNote) leaves.stream()
                    .filter(e -> e instanceof FlavorNote fn && "UPPERCASE".equals(fn.getFormatType()))
                    .findFirst().orElseThrow();
            assertThat(upperNote.getFormattedText()).isEqualTo("ESPRESSO DUBLU");

            DrinkPhotoProxy loadedPhoto = (DrinkPhotoProxy) leaves.stream()
                    .filter(DrinkPhotoProxy.class::isInstance)
                    .findFirst().orElseThrow();
            assertThat(loadedPhoto.getImageUrl()).isEqualTo("https://cdn.menubuilder.ro/latte.jpg");
            assertThat(loadedPhoto.getRealPhoto()).isNull(); // @Transient — lazy proxy preserved

            Price loadedPrice = (Price) leaves.stream()
                    .filter(Price.class::isInstance)
                    .findFirst().orElseThrow();
            assertThat(loadedPrice.getAmount()).isEqualTo(18.5);
            assertThat(loadedPrice.getCurrency()).isEqualTo("RON");

            NutritionAndPrep loadedNutrition = (NutritionAndPrep) leaves.stream()
                    .filter(NutritionAndPrep.class::isInstance)
                    .findFirst().orElseThrow();
            assertThat(loadedNutrition.getCalories()).isEqualTo(120);
            assertThat(loadedNutrition.getPrepTimeMinutes()).isEqualTo(4);

            // 11. Observer received all 8 successful creation events
            assertThat(receivedEvents).hasSize(8);

            // 12. SSE endpoint starts async stream cleanly
            mockMvc.perform(get("/api/menus-sse"))
                    .andExpect(request().asyncStarted())
                    .andExpect(status().isOk());
        } finally {
            menuSubject.detach(testObserver);
        }
    }
}
