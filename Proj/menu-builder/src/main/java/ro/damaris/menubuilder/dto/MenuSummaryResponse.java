package ro.damaris.menubuilder.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MenuSummaryResponse {

    private Long rootId;
    private String rootType;
    private String rootName;

    private int totalNodes;
    private int totalCategories;
    private int totalDrinks;
    private int totalFlavorNotes;
    private int totalPhotos;

    private double totalPrice;
    private double averagePrice;
    private double minPrice;
    private double maxPrice;

    private int totalCalories;
    private double averageCalories;

    private int totalPrepTimeMinutes;
    private double averagePrepTimeMinutes;
}
