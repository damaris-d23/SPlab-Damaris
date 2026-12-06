package ro.damaris.menubuilder.controllers;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import ro.damaris.menubuilder.dto.CreateFlavorNoteRequest;
import ro.damaris.menubuilder.dto.CreateNutritionRequest;
import ro.damaris.menubuilder.dto.CreatePhotoRequest;
import ro.damaris.menubuilder.dto.CreatePriceRequest;
import ro.damaris.menubuilder.dto.CreateSectionRequest;
import ro.damaris.menubuilder.dto.MenuListItemDto;
import ro.damaris.menubuilder.dto.NodeResponse;
import ro.damaris.menubuilder.models.BaseElement;
import ro.damaris.menubuilder.models.Category;
import ro.damaris.menubuilder.models.Drink;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.Menu;
import ro.damaris.menubuilder.models.MenuSection;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;
import ro.damaris.menubuilder.observer.MenuSubject;
import ro.damaris.menubuilder.persistence.CrudRepositoryAdapter;
import ro.damaris.menubuilder.visitors.MenuSummaryVisitor;
import ro.damaris.menubuilder.visitors.RenderMenuVisitor;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@RestController
@RequestMapping("/api/menus")
public class MenuController {

    private static final Set<String> VALID_FORMAT_TYPES = Set.of("NONE", "UPPERCASE", "QUOTE");

    private final CrudRepositoryAdapter<Menu, Long> menuRepositoryAdapter;
    private final CrudRepositoryAdapter<BaseElement, Long> baseElementRepositoryAdapter;
    private final MenuSubject menuSubject;

    public MenuController(
            CrudRepositoryAdapter<Menu, Long> menuRepositoryAdapter,
            CrudRepositoryAdapter<BaseElement, Long> baseElementRepositoryAdapter,
            MenuSubject menuSubject) {
        this.menuRepositoryAdapter = menuRepositoryAdapter;
        this.baseElementRepositoryAdapter = baseElementRepositoryAdapter;
        this.menuSubject = menuSubject;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<List<MenuListItemDto>> listMenus() {
        List<MenuListItemDto> menus = menuRepositoryAdapter.findAll().stream()
                .map(menu -> new MenuListItemDto(
                        menu.getId(),
                        menu.getName(),
                        menu.getChildren() != null ? menu.getChildren().size() : 0
                ))
                .toList();
        return ResponseEntity.ok(menus);
    }

    @GetMapping("/{id}/view")
    @Transactional(readOnly = true)
    public ResponseEntity<?> viewMenu(@PathVariable Long id) {
        Optional<Menu> menuOpt = menuRepositoryAdapter.findById(id);
        if (menuOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Meniul cu id " + id + " nu a fost găsit."));
        }

        RenderMenuVisitor visitor = new RenderMenuVisitor();
        menuOpt.get().accept(visitor);
        return ResponseEntity.ok(visitor.toResponse());
    }

    @GetMapping("/nodes/{nodeId}/view")
    @Transactional(readOnly = true)
    public ResponseEntity<?> viewNode(@PathVariable Long nodeId) {
        Optional<BaseElement> elementOpt = baseElementRepositoryAdapter.findById(nodeId);
        if (elementOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Nodul cu id " + nodeId + " nu a fost găsit."));
        }

        RenderMenuVisitor visitor = new RenderMenuVisitor();
        elementOpt.get().accept(visitor);
        return ResponseEntity.ok(visitor.toResponse());
    }

    @GetMapping("/{id}/summary")
    @Transactional(readOnly = true)
    public ResponseEntity<?> summarizeMenu(@PathVariable Long id) {
        Optional<Menu> menuOpt = menuRepositoryAdapter.findById(id);
        if (menuOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Meniul cu id " + id + " nu a fost găsit."));
        }

        MenuSummaryVisitor visitor = new MenuSummaryVisitor();
        menuOpt.get().accept(visitor);
        return ResponseEntity.ok(visitor.toResponse());
    }

    @GetMapping("/nodes/{nodeId}/summary")
    @Transactional(readOnly = true)
    public ResponseEntity<?> summarizeNode(@PathVariable Long nodeId) {
        Optional<BaseElement> elementOpt = baseElementRepositoryAdapter.findById(nodeId);
        if (elementOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Nodul cu id " + nodeId + " nu a fost găsit."));
        }

        MenuSummaryVisitor visitor = new MenuSummaryVisitor();
        elementOpt.get().accept(visitor);
        return ResponseEntity.ok(visitor.toResponse());
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> createMenu(@RequestBody CreateSectionRequest request) {
        if (request == null || request.getName() == null || request.getName().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Câmpul 'name' este obligatoriu."));
        }

        Menu savedMenu = menuRepositoryAdapter.save(new Menu(request.getName().trim()));
        NodeResponse response = NodeResponse.from(savedMenu, null);
        menuSubject.notifyObservers(response);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/nodes/{parentId}/categories")
    @Transactional
    public ResponseEntity<?> addCategory(@PathVariable Long parentId, @RequestBody CreateSectionRequest request) {
        if (request == null || request.getName() == null || request.getName().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Câmpul 'name' este obligatoriu."));
        }

        return addChildToSection(parentId, new Category(request.getName().trim()));
    }

    @PostMapping("/nodes/{parentId}/drinks")
    @Transactional
    public ResponseEntity<?> addDrink(@PathVariable Long parentId, @RequestBody CreateSectionRequest request) {
        if (request == null || request.getName() == null || request.getName().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Câmpul 'name' este obligatoriu."));
        }

        return addChildToSection(parentId, new Drink(request.getName().trim()));
    }

    @PostMapping("/nodes/{drinkId}/flavor-notes")
    @Transactional
    public ResponseEntity<?> addFlavorNote(@PathVariable Long drinkId, @RequestBody CreateFlavorNoteRequest request) {
        if (request == null || request.getText() == null || request.getText().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Câmpul 'text' este obligatoriu."));
        }

        String normalizedFormat = (request.getFormatType() == null || request.getFormatType().isBlank())
                ? "NONE"
                : request.getFormatType().trim().toUpperCase();

        if (!VALID_FORMAT_TYPES.contains(normalizedFormat)) {
            return ResponseEntity.badRequest().body(
                    Map.of("error", "Valoare invalidă pentru 'formatType'. Valori acceptate: NONE, UPPERCASE, QUOTE."));
        }

        return addChildToSection(drinkId, new FlavorNote(request.getText().trim(), normalizedFormat));
    }

    @PostMapping("/nodes/{drinkId}/photos")
    @Transactional
    public ResponseEntity<?> addPhoto(@PathVariable Long drinkId, @RequestBody CreatePhotoRequest request) {
        if (request == null || request.getImageUrl() == null || request.getImageUrl().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Câmpul 'imageUrl' este obligatoriu."));
        }

        return addChildToSection(drinkId, new DrinkPhotoProxy(request.getImageUrl().trim()));
    }

    @PostMapping("/nodes/{drinkId}/prices")
    @Transactional
    public ResponseEntity<?> addPrice(@PathVariable Long drinkId, @RequestBody CreatePriceRequest request) {
        if (request == null || request.getAmount() < 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "Câmpul 'amount' trebuie să fie >= 0."));
        }

        String currency = (request.getCurrency() == null || request.getCurrency().isBlank())
                ? "RON"
                : request.getCurrency().trim();

        return addChildToSection(drinkId, new Price(request.getAmount(), currency));
    }

    @PostMapping("/nodes/{drinkId}/nutrition")
    @Transactional
    public ResponseEntity<?> addNutrition(@PathVariable Long drinkId, @RequestBody CreateNutritionRequest request) {
        if (request == null || request.getCalories() < 0 || request.getPrepTimeMinutes() < 0) {
            return ResponseEntity.badRequest().body(
                    Map.of("error", "Câmpurile 'calories' și 'prepTimeMinutes' trebuie să fie >= 0."));
        }

        return addChildToSection(drinkId, new NutritionAndPrep(request.getCalories(), request.getPrepTimeMinutes()));
    }

    private ResponseEntity<?> addChildToSection(Long parentId, BaseElement child) {
        Optional<BaseElement> parentOpt = baseElementRepositoryAdapter.findById(parentId);
        if (parentOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Nodul părinte cu id " + parentId + " nu a fost găsit."));
        }

        BaseElement parent = parentOpt.get();
        if (!(parent instanceof MenuSection parentSection)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "Nodul cu id " + parentId + " nu este un nod compus (MenuSection)."));
        }

        BaseElement savedChild = baseElementRepositoryAdapter.save(child);
        parentSection.add(savedChild);
        baseElementRepositoryAdapter.save(parentSection);

        NodeResponse response = NodeResponse.from(savedChild, parentId);
        menuSubject.notifyObservers(response);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
