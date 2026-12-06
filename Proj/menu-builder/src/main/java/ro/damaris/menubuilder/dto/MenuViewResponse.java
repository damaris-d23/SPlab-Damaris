package ro.damaris.menubuilder.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MenuViewResponse {
    private MenuNodeViewDto tree;
    private String renderedText;
}
