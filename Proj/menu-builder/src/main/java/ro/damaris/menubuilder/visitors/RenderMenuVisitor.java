package ro.damaris.menubuilder.visitors;

import ro.damaris.menubuilder.dto.MenuNodeViewDto;
import ro.damaris.menubuilder.dto.MenuViewResponse;
import ro.damaris.menubuilder.models.BaseElement;
import ro.damaris.menubuilder.models.Category;
import ro.damaris.menubuilder.models.Drink;
import ro.damaris.menubuilder.models.DrinkPhoto;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.Menu;
import ro.damaris.menubuilder.models.MenuSection;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

public class RenderMenuVisitor implements MenuVisitor {

    private final Deque<MenuNodeViewDto> stack = new ArrayDeque<>();
    private final StringBuilder renderedText = new StringBuilder();
    private MenuNodeViewDto root;
    private int depth = 0;

    @Override
    public void visit(Menu menu) {
        visitSection(menu, "Menu");
    }

    @Override
    public void visit(Category category) {
        visitSection(category, "Category");
    }

    @Override
    public void visit(Drink drink) {
        visitSection(drink, "Drink");
    }

    @Override
    public void visit(FlavorNote flavorNote) {
        String formatted = flavorNote.getFormattedText();
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("rawText", flavorNote.getText());
        details.put("formattedText", formatted);
        details.put("formatType", flavorNote.getFormatType());

        MenuNodeViewDto node = new MenuNodeViewDto(
                flavorNote.getId(),
                "FlavorNote",
                null,
                details,
                new ArrayList<>()
        );
        attachNode(node);
        renderedText.append(indent()).append("FlavorNote: ").append(formatted).append('\n');
    }

    @Override
    public void visit(DrinkPhoto drinkPhoto) {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("imageUrl", drinkPhoto.getImageUrl());

        MenuNodeViewDto node = new MenuNodeViewDto(
                drinkPhoto.getId(),
                "DrinkPhoto",
                null,
                details,
                new ArrayList<>()
        );
        attachNode(node);
        renderedText.append(indent()).append("DrinkPhoto: ").append(drinkPhoto.getImageUrl()).append('\n');
    }

    @Override
    public void visit(DrinkPhotoProxy drinkPhotoProxy) {
        DrinkPhoto realPhoto = drinkPhotoProxy.loadPhoto();
        String url = realPhoto != null ? realPhoto.getImageUrl() : drinkPhotoProxy.getImageUrl();

        Map<String, Object> details = new LinkedHashMap<>();
        details.put("imageUrl", url);

        MenuNodeViewDto node = new MenuNodeViewDto(
                drinkPhotoProxy.getId(),
                "DrinkPhotoProxy",
                null,
                details,
                new ArrayList<>()
        );
        attachNode(node);
        renderedText.append(indent()).append("DrinkPhoto: ").append(url).append('\n');
    }

    @Override
    public void visit(Price price) {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("amount", price.getAmount());
        details.put("currency", price.getCurrency());

        MenuNodeViewDto node = new MenuNodeViewDto(
                price.getId(),
                "Price",
                null,
                details,
                new ArrayList<>()
        );
        attachNode(node);
        renderedText.append(indent())
                .append(String.format(Locale.US, "Price: %.2f %s", price.getAmount(), price.getCurrency()))
                .append('\n');
    }

    @Override
    public void visit(NutritionAndPrep nutritionAndPrep) {
        Map<String, Object> details = new LinkedHashMap<>();
        details.put("calories", nutritionAndPrep.getCalories());
        details.put("prepTimeMinutes", nutritionAndPrep.getPrepTimeMinutes());

        MenuNodeViewDto node = new MenuNodeViewDto(
                nutritionAndPrep.getId(),
                "NutritionAndPrep",
                null,
                details,
                new ArrayList<>()
        );
        attachNode(node);
        renderedText.append(indent())
                .append("NutritionAndPrep: ")
                .append(nutritionAndPrep.getCalories()).append(" kcal, ")
                .append(nutritionAndPrep.getPrepTimeMinutes()).append(" min\n");
    }

    public MenuNodeViewDto getTree() {
        return root;
    }

    public String getRenderedText() {
        return renderedText.toString().stripTrailing();
    }

    public MenuViewResponse toResponse() {
        return new MenuViewResponse(root, getRenderedText());
    }

    private void visitSection(MenuSection section, String type) {
        MenuNodeViewDto node = new MenuNodeViewDto(
                section.getId(),
                type,
                section.getName(),
                new LinkedHashMap<>(),
                new ArrayList<>()
        );
        attachNode(node);
        renderedText.append(indent()).append(type).append(": ").append(section.getName()).append('\n');

        stack.push(node);
        depth++;
        if (section.getChildren() != null) {
            for (BaseElement child : section.getChildren()) {
                child.accept(this);
            }
        }
        depth--;
        stack.pop();
    }

    private void attachNode(MenuNodeViewDto node) {
        if (stack.isEmpty()) {
            root = node;
        } else {
            stack.peek().getChildren().add(node);
        }
    }

    private String indent() {
        return "  ".repeat(depth);
    }
}
