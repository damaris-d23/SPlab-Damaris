package ro.damaris.menubuilder.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import ro.damaris.menubuilder.models.BaseElement;
import ro.damaris.menubuilder.models.DrinkPhoto;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.MenuSection;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;

@Data
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class NodeResponse {

    private Long id;
    private String type;
    private Long parentId;
    private String name;
    private String text;
    private String formatType;
    private String formattedText;
    private String imageUrl;
    private Double amount;
    private String currency;
    private Integer calories;
    private Integer prepTimeMinutes;

    public static NodeResponse from(BaseElement element, Long parentId) {
        NodeResponse response = new NodeResponse();
        response.setId(element.getId());
        response.setType(element.getClass().getSimpleName());
        response.setParentId(parentId);

        if (element instanceof MenuSection section) {
            response.setName(section.getName());
        } else if (element instanceof FlavorNote note) {
            response.setText(note.getText());
            response.setFormatType(note.getFormatType());
            response.setFormattedText(note.getFormattedText());
        } else if (element instanceof DrinkPhotoProxy photoProxy) {
            response.setImageUrl(photoProxy.getImageUrl());
        } else if (element instanceof DrinkPhoto photo) {
            response.setImageUrl(photo.getImageUrl());
        } else if (element instanceof Price price) {
            response.setAmount(price.getAmount());
            response.setCurrency(price.getCurrency());
        } else if (element instanceof NutritionAndPrep nutrition) {
            response.setCalories(nutrition.getCalories());
            response.setPrepTimeMinutes(nutrition.getPrepTimeMinutes());
        }

        return response;
    }
}
